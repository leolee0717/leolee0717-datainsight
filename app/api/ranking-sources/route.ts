import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { getReportRole } from "@/lib/report-session";
import { isRankingCategory } from "@/lib/rankings";
import { randomUUID } from "node:crypto";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (data: unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function init(){await getPool().query("CREATE TABLE IF NOT EXISTS datainsight_ranking_sources (id UUID PRIMARY KEY, category TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, url TEXT, pdf BYTEA, created_at TIMESTAMPTZ DEFAULT NOW())");}
export async function GET(req:NextRequest){
 if(!await getReportRole())return reply({error:"请先登录"},401);
 const category=req.nextUrl.searchParams.get("category"),id=req.nextUrl.searchParams.get("id");
 if(!isRankingCategory(category))return reply({error:"分类无效"},400);
 try{await init();if(id){const r=await getPool().query("SELECT pdf FROM datainsight_ranking_sources WHERE id::text=$1 AND category=$2",[id,category]);if(!r.rows[0]?.pdf)return reply({error:"文件不存在"},404);return new NextResponse(new Uint8Array(r.rows[0].pdf),{headers:{"Content-Type":"application/pdf","Content-Disposition":req.nextUrl.searchParams.has("download")?'attachment; filename="ranking.pdf"':'inline; filename="ranking.pdf"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}
 const r=await getPool().query("SELECT id,title,description,url,pdf IS NOT NULL AS has_pdf,created_at FROM datainsight_ranking_sources WHERE category=$1 ORDER BY created_at DESC",[category]);return reply({items:r.rows});}catch{return reply({error:"读取资料失败"},503);}
}
export async function POST(req:NextRequest){
 if(await getReportRole()!=="admin")return reply({error:"仅管理员可添加"},403);
 const category=req.nextUrl.searchParams.get("category");if(!isRankingCategory(category))return reply({error:"分类无效"},400);
 try{if(Number(req.headers.get("content-length")||0)>13*1024*1024)return reply({error:"文件过大"},413);
 const form=await req.formData(),title=String(form.get("title")||"").trim(),description=String(form.get("description")||"").trim(),url=String(form.get("url")||"").trim(),file=form.get("pdf");
 if(!title||title.length>300||description.length>10000||url.length>4000)return reply({error:"标题或内容无效"},400);
 let pdf:Buffer|null=null;
 if(file instanceof File&&file.size){if(file.size>12*1024*1024)return reply({error:"PDF 最大12MB"},413);pdf=Buffer.from(await file.arrayBuffer());if(pdf.subarray(0,5).toString()!=="%PDF-")return reply({error:"仅支持PDF"},400);}
 if(url){let u:URL;try{u=new URL(url);}catch{return reply({error:"链接无效"},400);}if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return reply({error:"仅支持HTTP/HTTPS链接"},400);}
 if(!pdf&&!url)return reply({error:"请上传PDF或添加链接"},400);
 await init();await getPool().query("INSERT INTO datainsight_ranking_sources(id,category,title,description,url,pdf) VALUES($1,$2,$3,$4,$5,$6)",[randomUUID(),category,title,description,url||null,pdf]);return reply({ok:true},201);
 }catch{return reply({error:"保存资料失败"},503);}
}
export async function DELETE(req:NextRequest){if(await getReportRole()!=="admin")return reply({error:"仅管理员可删除"},403);const category=req.nextUrl.searchParams.get("category"),id=req.nextUrl.searchParams.get("id");if(!isRankingCategory(category)||!id)return reply({error:"参数无效"},400);try{await init();await getPool().query("DELETE FROM datainsight_ranking_sources WHERE id::text=$1 AND category=$2",[id,category]);return reply({ok:true});}catch{return reply({error:"删除失败"},503);}}
