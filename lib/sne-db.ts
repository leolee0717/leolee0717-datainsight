import {getPool} from "./db";
import {sneDims} from "./sne-fields";
import type {PoolClient} from "pg";

const state=globalThis as unknown as {sneReady?:Promise<unknown>};
export async function ensureSneTables(){
  if(!state.sneReady)state.sneReady=getPool().query(`
    CREATE TABLE IF NOT EXISTS datainsight_sne_imports(
      id UUID PRIMARY KEY, file_name TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ, row_count INTEGER, summary JSONB
    );
    CREATE TABLE IF NOT EXISTS datainsight_sne_rows(
      import_id UUID NOT NULL REFERENCES datainsight_sne_imports(id),
      row_no INTEGER NOT NULL, period TEXT NOT NULL, sales BIGINT NOT NULL, mwh DOUBLE PRECISION NOT NULL,
      fields JSONB NOT NULL, PRIMARY KEY(import_id,row_no)
    );
    CREATE INDEX IF NOT EXISTS datainsight_sne_period_idx ON datainsight_sne_rows(import_id,period);
  `).catch(e=>{state.sneReady=undefined;throw e});
  await state.sneReady;
}
type Vec=[number,number,number];
const vals=(row:Record<string,unknown>):Vec=>[Number(row.sales),Number(row.mwh),Number(row.n)];
export async function aggregateSne(client:PoolClient,id:string){
  const totals=await client.query(`SELECT period,SUM(sales) sales,SUM(mwh) mwh,COUNT(*) n FROM datainsight_sne_rows WHERE import_id=$1 GROUP BY period ORDER BY period`,[id]);
  const dates:string[]=totals.rows.map(r=>r.period);
  const date_rows=Object.fromEntries(totals.rows.map(r=>[r.period,Number(r.n)]));
  const dims:Record<string,string[]>={},data:Record<string,Record<string,Vec[]>>={};
  for(const [key,col] of sneDims){
    const result=await client.query(`SELECT period,COALESCE(NULLIF(btrim(fields->>${col}),''),'未分类') name,SUM(sales) sales,SUM(mwh) mwh,COUNT(*) n FROM datainsight_sne_rows WHERE import_id=$1 GROUP BY period,2`,[id]);
    const names=[...new Set<string>(result.rows.map(r=>r.name))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
    dims[key]=names;
    const index=new Map(names.map((n,i)=>[n,i]));
    const map:Record<string,Vec[]>=Object.fromEntries(dates.map(d=>[d,names.map(()=>[0,0,0] as Vec)]));
    for(const r of result.rows)map[r.period][index.get(r.name)!]=vals(r);
    data[key]=map;
  }
  const countryRows=await client.query(`SELECT period,COALESCE(NULLIF(btrim(fields->>3),''),'未分类') market,COALESCE(NULLIF(btrim(fields->>5),''),'未分类') country,COALESCE(NULLIF(btrim(fields->>12),''),'未分类') kind,SUM(sales) sales,SUM(mwh) mwh,COUNT(*) n FROM datainsight_sne_rows WHERE import_id=$1 GROUP BY period,2,3,4`,[id]);
  const names=(key:string)=>[...new Set<string>(countryRows.rows.map(r=>r[key]))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
  const markets=names("market"),countries=names("country"),types=names("kind");
  const mi=new Map(markets.map((n,i)=>[n,i])),ci=new Map(countries.map((n,i)=>[n,i])),ti=new Map(types.map((n,i)=>[n,i]));
  const cdata:Record<string,number[][]>=Object.fromEntries(dates.map(d=>[d,[]]));
  for(const r of countryRows.rows)cdata[r.period].push([mi.get(r.market)!,ci.get(r.country)!,ti.get(r.kind)!,...vals(r)]);
  const sum=(key:string)=>totals.rows.reduce((s,r)=>s+Number(r[key]),0);
  return {
    cross:{meta:{source:"SNE Research EV&Battery Tracker Database",total_rows:sum("n"),date_rows,total_sales_volume:sum("sales"),total_battery_installation_mwh:sum("mwh")},dates,dims,data},
    country:{dates,markets,countries,types,data:cdata}
  };
}
