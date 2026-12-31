export const sneFields = [
  "Date", "Year", "Month", "VS_Market", "VS_Region", "VS_Country/Territory",
  "VS_Manufacturer_Group", "VS_Manufacturer", "VS_Model", "VS_Model_Ver", "VS_Segment",
  "VS_Body", "VS_Propilsion", "VS_Propilsion_Ver", "VS_Vehicle_Type", "Battery_Capacity",
  "Battery_Type", "Battery_Chemical", "Battery_Voltage", "Battery_Cell#s", "Battery_Cell_Ah",
  "Battery_Supplier", "Overall_Length(mm)", "EV_Range(km)", "Sales_Volume", "Battery_Installatiion(MWh)"
] as const;
export type SneRow = (string | number | null)[];
export const sneDims = [
  ["VS_Market",3],["VS_Manufacturer_Group",6],["Battery_Chemical",17],["Battery_Supplier",21],
  ["VS_Region",4],["VS_Propilsion",12],["Battery_Type",16],["VS_Vehicle_Type",14]
] as const;
export function validRow(row: unknown): row is SneRow {
  return Array.isArray(row) && row.length === sneFields.length &&
    row.every(v=>v===null || typeof v==="string" && v.length<=2000 || typeof v==="number" && Number.isFinite(v)) &&
    /^20\d{2}(0[1-9]|1[0-2])$/.test(String(row[0])) &&
    String(row[1])===String(row[0]).slice(0,4) && String(row[2]).padStart(2,"0")===String(row[0]).slice(4) &&
    typeof row[24]==="number" && Number.isSafeInteger(row[24]) && typeof row[25]==="number" && Number.isFinite(row[25]);
}
