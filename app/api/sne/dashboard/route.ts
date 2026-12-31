import {NextResponse} from "next/server";
import {getReportRole} from "@/lib/report-session";
import {getPool} from "@/lib/db";
import {ensureSneTables} from "@/lib/sne-db";
import {sneTemplate} from "@/lib/sne-template";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
  if(!await getReportRole())return new NextResponse("请先登录平台",{status:401});
  try{
    await ensureSneTables();
    const r=await getPool().query("SELECT summary FROM datainsight_sne_imports WHERE completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT 1");
    if(!r.rowCount)return new NextResponse("暂无已发布数据",{status:404});
    const {cross,country}=r.rows[0].summary;
    const safe=(v:unknown)=>JSON.stringify(v).replace(/</g,"\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
    const html=sneTemplate.replace("__SNE_CROSS_JSON__",()=>safe(cross)).replace("__SNE_COUNTRY_JSON__",()=>safe(country));
    return new NextResponse(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}});
  }catch(e){console.error("SNE dashboard",e);return new NextResponse("看板读取失败",{status:503});}
}
