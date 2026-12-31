// Streaming reader for the Sheet1 XLSX layout. Does not load the expanded worksheet into memory.
import {sneFields, validRow, type SneRow} from "./sne-fields";
type Entry={method:number;compressed:number;size:number;offset:number};
const decoder=new TextDecoder();
async function zipEntries(file:Blob) {
  const tail=new Uint8Array(await file.slice(Math.max(0,file.size-65557)).arrayBuffer()), tv=new DataView(tail.buffer);
  let e=tail.length-22; for(;e>=0;e--) if(tv.getUint32(e,true)===0x06054b50 && e+22+tv.getUint16(e+20,true)===tail.length)break;
  if(e<0)throw Error("无效 XLSX 压缩包");
  const size=tv.getUint32(e+12,true),offset=tv.getUint32(e+16,true);
  if(size>8*1024*1024 || offset+size>file.size)throw Error("不支持该 XLSX 压缩结构");
  const cd=new Uint8Array(await file.slice(offset,offset+size).arrayBuffer()),v=new DataView(cd.buffer),out=new Map<string,Entry>();
  for(let p=0;p+46<=cd.length;){
    if(v.getUint32(p,true)!==0x02014b50)throw Error("XLSX 目录损坏");
    const n=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true);
    out.set(decoder.decode(cd.slice(p+46,p+46+n)),{method:v.getUint16(p+10,true),compressed:v.getUint32(p+20,true),size:v.getUint32(p+24,true),offset:v.getUint32(p+42,true)});
    p+=46+n+x+c;
  }return out;
}
async function streamEntry(file:Blob,e:Entry) {
  if(e.size>2_000_000_000)throw Error("工作表展开体积超出上限");
  const h=new DataView(await file.slice(e.offset,e.offset+30).arrayBuffer());
  if(h.getUint32(0,true)!==0x04034b50)throw Error("XLSX 文件头损坏");
  const start=e.offset+30+h.getUint16(26,true)+h.getUint16(28,true);
  if(start+e.compressed>file.size)throw Error("XLSX 文件不完整");
  const stream=file.slice(start,start+e.compressed).stream();
  if(e.method===0)return stream;
  if(e.method!==8)throw Error("不支持该 XLSX 压缩方式");
  return stream.pipeThrough(new DecompressionStream("deflate-raw"));
}
function xmlText(s:string){return s.replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,(_,v:string)=>{
  if(v[0]==="#"){const n=v[1]==="x"?parseInt(v.slice(2),16):Number(v.slice(1));return String.fromCodePoint(n);}
  return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'"} as Record<string,string>)[v]||"";
});}
function texts(s:string){return Array.from(s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),m=>xmlText(m[1])).join("");}
function decodeRow(xml:string,shared:string[]):SneRow {
  const out:SneRow=Array(26).fill(null);
  const cell=/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  for(const m of xml.matchAll(cell)){
    const ref=/\br="([A-Z]+)\d+"/.exec(m[1]);if(!ref)continue;
    let idx=0; for(const c of ref[1])idx=idx*26+c.charCodeAt(0)-64;idx--;
    if(idx<0||idx>=26)continue;
    const type=/\bt="([^"]+)"/.exec(m[1])?.[1]||"n",body=m[2]||"",raw=/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body)?.[1];
    if(type==="inlineStr"){const value=texts(body);out[idx]=value||null;}
    else if(raw!==undefined){const v=xmlText(raw);out[idx]=type==="s"?(shared[Number(v)]??null):type==="n"&&v!==""?Number(v):v;}
  }return out;
}
export async function parseSneXlsx(file:Blob,onBatch:(rows:SneRow[],offset:number)=>Promise<void>,onProgress?:(n:number)=>void){
  const entries=await zipEntries(file),sheet=entries.get("xl/worksheets/sheet1.xml");
  if(!sheet)throw Error("未找到 Sheet1，请使用 SNE 标准工作簿");
  let shared:string[]=[];
  const ss=entries.get("xl/sharedStrings.xml");
  if(ss){if(ss.size>64*1024*1024)throw Error("共享字符串表过大");const xml=await new Response(await streamEntry(file,ss)).text();shared=Array.from(xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g),m=>texts(m[1]));}
  const reader=(await streamEntry(file,sheet)).pipeThrough(new TextDecoderStream()).getReader();
  let pending="",count=0,header=false,batch:SneRow[]=[];
  async function flush(){if(!batch.length)return;await onBatch(batch,count-batch.length);onProgress?.(count);batch=[];}
  try{
    for(;;){const {value,done}=await reader.read();if(done)break;pending+=value;
      let pos=0,end:number;while((end=pending.indexOf("</row>",pos))>=0){
        const rowStart=pending.indexOf("<row",pos);if(rowStart>=0&&rowStart<end){
          const row=decodeRow(pending.slice(rowStart,end+6),shared);
          if(!header){if(sneFields.some((v,i)=>row[i]!==v))throw Error("Sheet1 表头与 SNE 26 字段模板不一致");header=true;}
          else if(row.some(v=>v!==null)){if(!validRow(row))throw Error("第 "+(count+2)+" 行数据格式无效");batch.push(row);count++;if(batch.length>=4000)await flush();}
        }pos=end+6;
      }pending=pending.slice(pos);
      if(pending.length>2_000_000)throw Error("工作表行结构异常");
    }
    await flush();if(!header||!count)throw Error("没有有效明细");
    if(!pending.includes("</worksheet>"))throw Error("工作表未完整读取");
    return count;
  }finally{await reader.cancel().catch(()=>{});}
}
