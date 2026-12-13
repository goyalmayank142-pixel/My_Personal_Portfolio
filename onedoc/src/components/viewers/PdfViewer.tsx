import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { loadPdfDocument } from '../../utils/parsers';

interface PdfViewerProps {
  blob: Blob;
  extractedText: string;
}

type PaperTint = 'crisp' | 'warm' | 'sky';

export function PdfViewer({ blob, extractedText }: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [numPages, setNumPages] = useState<number>(1);
  const [pageNum, setPageNum] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.2);
  const [tint, setTint] = useState<PaperTint>('crisp');
  const [showTextLayer, setShowTextLayer] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const pdfRef = useRef<Awaited<ReturnType<typeof loadPdfDocument>> | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setPageNum(1);

    readBlobAsArrayBuffer(blob)
      .then((buf) => loadPdfDocument(buf))
      .then((pdf) => {
        if (cancelled) {
          void pdf.destroy();
          return;
        }
        pdfRef.current = pdf;
        setNumPages(pdf.numPages);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not render PDF preview in-browser. You can still download this file.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (pdfRef.current) {
        void pdfRef.current.destroy();
        pdfRef.current = null;
      }
    };
  }, [blob]);

  useEffect(() => {
    const pdf = pdfRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || loading || error) return;

    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<unknown> } | null = null;

    pdf.getPage(pageNum).then((page) => {
      if (cancelled) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: zoom });
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      });
      renderTask.promise.catch(() => {
        // Ignore cancelled render task when rapidly zooming/paging
      });
    });

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pageNum, zoom, loading, error]);

  const stageClass =
    tint === 'warm'
      ? 'bg-amber-50'
      : tint === 'sky'
        ? 'bg-sky-50'
        : 'bg-slate-100';

  return (
    <div className="flex flex-col h-full gap-3">
      {/* PDF Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sky-50/90 border border-sky-200 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            disabled={pageNum <= 1}
            className="p-1.5 rounded-xl bg-white border border-sky-200 text-slate-700 hover:bg-sky-100 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2.5 font-bold text-sky-900">
            Page {pageNum} of {numPages}
          </span>
          <button
            type="button"
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            disabled={pageNum >= numPages}
            className="p-1.5 rounded-xl bg-white border border-sky-200 text-slate-700 hover:bg-sky-100 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
            className="p-1.5 rounded-xl bg-white border border-sky-200 text-slate-700 hover:bg-sky-100"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-2 font-bold text-slate-700 min-w-[48px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
            className="p-1.5 rounded-xl bg-white border border-sky-200 text-slate-700 hover:bg-sky-100"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-sky-200 mx-1" />

          {(['crisp', 'warm', 'sky'] as PaperTint[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTint(t)}
              className={`px-2.5 py-1 rounded-xl font-semibold capitalize border transition ${
                tint === t
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white text-slate-600 border-sky-200 hover:bg-sky-100'
              }`}
            >
              {t}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowTextLayer((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-semibold border transition ${
              showTextLayer
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            {showTextLayer ? 'Show Canvas' : 'Copyable Text'}
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className={`flex-1 overflow-auto rounded-2xl border border-slate-200 p-4 ${stageClass}`}>
        {loading && (
          <div className="py-16 text-center text-sm font-semibold text-sky-700">
            Rendering PDF pages...
          </div>
        )}
        {error && (
          <div className="max-w-lg mx-auto my-10 rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm text-rose-800">
            {error}
          </div>
        )}
        {!loading && !error && showTextLayer && (
          <div className="max-w-3xl mx-auto rounded-2xl bg-white border border-slate-200 p-6 shadow-sm whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {extractedText || 'No selectable text extracted (this PDF may be image-only).'}
          </div>
        )}
        {!loading && !error && !showTextLayer && (
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              className="rounded-xl shadow-md bg-white border border-slate-200"
            />
          </div>
        )}
      </div>
    </div>
  );
}
