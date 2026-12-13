import { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { parseDocxToHtmlAndText } from '../../utils/parsers';

interface DocxViewerProps {
  blob: Blob;
  ext: string;
}

export function DocxViewer({ blob, ext }: DocxViewerProps) {
  const [html, setHtml] = useState<string>('');
  const [wordCount, setWordCount] = useState<number>(0);
  const [wide, setWide] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    readBlobAsArrayBuffer(blob)
      .then((buf) => parseDocxToHtmlAndText(buf))
      .then((res) => {
        if (cancelled) return;
        setHtml(res.html);
        const words = res.text ? res.text.split(/\s+/).filter(Boolean).length : 0;
        setWordCount(words);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [blob]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-violet-50 border border-violet-200 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-lg bg-violet-200/70 text-violet-900 font-bold uppercase">
            .{ext}
          </span>
          <span className="font-semibold text-violet-900">
            {wordCount.toLocaleString()} words extracted &amp; indexed
          </span>
        </div>
        <button
          type="button"
          onClick={() => setWide((w) => !w)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-violet-200 text-violet-800 font-semibold hover:bg-violet-100"
        >
          {wide ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {wide ? 'Comfortable Width' : 'Wide View'}
        </button>
      </div>

      <div className="flex-1 overflow-auto rounded-2xl border border-slate-200 bg-violet-50/40 p-4 md:p-6">
        {loading ? (
          <div className="py-16 text-center text-sm font-semibold text-violet-700">
            Formatting Word document...
          </div>
        ) : (
          <article
            className={`doc-html mx-auto rounded-2xl bg-white border border-violet-100 shadow-sm p-6 md:p-8 ${
              wide ? 'max-w-5xl' : 'max-w-3xl'
            }`}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
      </div>
    </div>
  );
}
