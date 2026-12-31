// PDF processing is performed entirely in the user's browser.
export async function renderPdfCover(bytes: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: false });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(560 / base.width, 760 / base.height) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法生成封面");
    await page.render({ canvasContext: context, viewport, background: "white" }).promise;
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    await task.destroy();
  }
}
