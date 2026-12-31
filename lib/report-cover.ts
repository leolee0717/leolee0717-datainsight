/** Only raster image formats are served inline; never serve uploaded HTML or SVG. */
export function decodeCover(value: unknown): { data: Buffer; mime: string } | null {
  if (typeof value !== "string" || !value) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length > Math.ceil(2 * 1024 * 1024 / 3) * 4) throw new Error("封面须为 JPG、PNG 或 WebP 图片，大小不超过 2 MB。");
  const data = Buffer.from(match[2], "base64");
  const mime = match[1];
  const png = data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
  const webp = data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  if (data.length > 2 * 1024 * 1024 || !(mime === "image/png" ? png : mime === "image/jpeg" ? jpeg : webp)) throw new Error("封面文件格式不正确或超过 2 MB。");
  return { data, mime };
}
