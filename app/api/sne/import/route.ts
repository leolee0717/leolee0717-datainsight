import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {getReportRole} from "@/lib/report-session";
import {getPool} from "@/lib/db";
import {ensureSneTables,aggregateSne} from "@/lib/sne-db";
import {validRow} from "@/lib/sne-fields";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
  const role=await getReportRole();if(!role)return reply({error:"请先登录平台"},401);
  try{await ensureSneTables();const r=await getPool().query("SELECT id,file_name,completed_at,row_count,summary->'cross'->'dates' dates FROM datainsight_sne_imports WHERE completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT 1");return reply({dataset:r.rows[0]??null});}
  catch(e){console.error("SNE status",e);return reply({error:"数据库暂时不可用"},503);}
}
export async function POST(req:NextRequest){
  const role=await getReportRole();if(!role)return reply({error:"请先登录平台"},401);if(role!=="admin")return reply({error:"仅管理员可导入数据"},403);
  if(Number(req.headers.get("content-length")||0)>8*1024*1024)return reply({error:"数据批次太大"},413);
  let body:any;
  try{const raw=await req.text();if(Buffer.byteLength(raw)>8*1024*1024)return reply({error:"数据批次太大"},413);body=JSON.parse(raw);}catch{return reply({error:"请求格式错误"},400);}
  if(!body||typeof body!=="object")return reply({error:"请求格式错误"},400);
  if(body.action==="start"){
    if(typeof body.fileName!=="string"||!body.fileName.trim()||body.fileName.length>240)return reply({error:"文件名不合法"},400);
    try{await ensureSneTables();const id=randomUUID();await getPool().query("INSERT INTO datainsight_sne_imports(id,file_name) VALUES($1,$2)",[id,body.fileName]);return reply({id},201);}catch(e){console.error("SNE start",e);return reply({error:"无法建立导入任务"},503);}
  }
  if(typeof body.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id))return reply({error:"无效导入编号"},400);
  if(body.action!=="batch"&&body.action!=="finish")return reply({error:"无效操作"},400);
  if(body.action==="batch"&&(!Array.isArray(body.rows)||body.rows.length<1||body.rows.length>4000||!Number.isSafeInteger(body.offset)||body.offset<0||body.offset+body.rows.length>2000000||!body.rows.every(validRow)))return reply({error:"明细数据格式不正确"},400);
  if(body.action==="finish"&&(!Number.isSafeInteger(body.count)||body.count<1||body.count>2000000))return reply({error:"无效记录数"},400);
  try{
    await ensureSneTables();const client=await getPool().connect();
    try{
      await client.query("BEGIN");
      const r=await client.query("SELECT completed_at FROM datainsight_sne_imports WHERE id=$1 FOR UPDATE",[body.id]);
      if(!r.rowCount||r.rows[0].completed_at){await client.query("ROLLBACK");return reply({error:"导入编号无效或已经完成"},409);}
      if(body.action==="batch"){
        await client.query(`INSERT INTO datainsight_sne_rows(import_id,row_no,period,sales,mwh,fields)
          SELECT $1,$2::int+pos::int,element->>0,(element->>24)::bigint,(element->>25)::float8,element
          FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS j(element,pos) ON CONFLICT DO NOTHING`,[body.id,body.offset,JSON.stringify(body.rows)]);
      }else{
        const check=await client.query("SELECT COUNT(*) n,MIN(row_no) lo,MAX(row_no) hi FROM datainsight_sne_rows WHERE import_id=$1",[body.id]);
        const row=check.rows[0];
        if(Number(row.n)!==body.count||row.lo!==1||row.hi!==body.count){await client.query("ROLLBACK");return reply({error:"明细未完整接收，未发布数据"},409);}
        const summary=await aggregateSne(client,body.id);
        await client.query("UPDATE datainsight_sne_imports SET completed_at=NOW(),row_count=$2,summary=$3::jsonb WHERE id=$1",[body.id,body.count,JSON.stringify(summary)]);
      }
      await client.query("COMMIT");return reply({ok:true});
    }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  }catch(e){console.error("SNE import",e);return reply({error:"数据库导入失败；既有已发布数据不受影响"},503);}
}
