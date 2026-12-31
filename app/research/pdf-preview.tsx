"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function PdfPreview({ id }: { id: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [rendering, setRendering] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const abort = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    setPdf(null); setPage(1); setError("");
    (async () => {
      try {
        const response = await fetch("/api/reports/" + id + "/download", { signal: abort.signal, cache: "no-store" });
        if (!response.ok) throw new Error("无法读取报告");
        const bytes = await response.arrayBuffer();
        const pdfjs = await import("pdfjs-dist");
        if (abort.signal.aborted) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        task = pdfjs.getDocument({ data: bytes, isEvalSupported: false });
        const document = await task.promise;
        if (!abort.signal.aborted) setPdf(document);
      } catch {
        if (!abort.signal.aborted) setError("此 PDF 无法在线预览，请下载原文件阅读。");
      }
    })();
    return () => { abort.abort(); void task?.destroy().catch(() => {}); };
  }, [id]);

  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    setRendering(true);
    (async () => {
      try {
        const pdfPage = await pdf.getPage(page);
        if (cancelled || !canvas.current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: Math.min(1400 / base.width, 1800 / base.height) });
        const element = canvas.current;
        element.width = Math.ceil(viewport.width);
        element.height = Math.ceil(viewport.height);
        const context = element.getContext("2d");
        if (!context) throw new Error("无法绘制");
        task = pdfPage.render({ canvasContext: context, viewport, background: "white" });
        await task.promise;
      } catch {
        if (!cancelled) setError("页面渲染失败，请下载原文件阅读。");
      } finally { if (!cancelled) setRendering(false); }
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [pdf, page]);

  if (error) return <p className="research-preview-empty" role="alert">{error}</p>;
  if (!pdf) return <p className="research-preview-empty" role="status">正在加载 PDF…</p>;
  return <div className="research-preview">
    <div className="research-preview-toolbar"><button type="button" className="research-secondary" disabled={page === 1 || rendering} onClick={() => setPage(p => p - 1)}><ChevronLeft size={16}/> 上一页</button><span>第 {page} / {pdf.numPages} 页</span><button type="button" className="research-secondary" disabled={page === pdf.numPages || rendering} onClick={() => setPage(p => p + 1)}>下一页 <ChevronRight size={16}/></button></div>
    <div className="research-preview-canvas"><canvas ref={canvas} aria-label={"PDF 第 " + page + " 页"}/></div>
  </div>;
}
