import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, StickyNote } from 'lucide-react';
import { readBlobAsArrayBuffer } from '../../utils/gatekeeper';
import { parsePptxSlides, type ParsedSlide } from '../../utils/parsers';

interface SlidesViewerProps {
  blob: Blob;
}

export function SlidesViewer({ blob }: SlidesViewerProps) {
  const [slides, setSlides] = useState<ParsedSlide[]>([]);
  const [current, setCurrent] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    readBlobAsArrayBuffer(blob)
      .then((buf) => parsePptxSlides(buf))
      .then((res) => {
        if (cancelled) return;
        setSlides(
          res.slides.length > 0
            ? res.slides
            : [
                {
                  index: 1,
                  title: 'No text slides found in presentation',
                  bullets: ['This slide deck may contain image-only slides.'],
                  notes: '',
                },
              ],
        );
        setCurrent(0);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [blob]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') {
        setCurrent((c) => Math.min(slides.length - 1, c + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrent((c) => Math.max(0, c - 1));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  const active = slides[current];

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs">
        <span className="font-bold text-amber-900">
          Slide {slides.length ? current + 1 : 0} of {slides.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
            disabled={current <= 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-amber-200 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <button
            type="button"
            onClick={() => setCurrent((c) => Math.min(slides.length - 1, c + 1))}
            disabled={current >= slides.length - 1}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-amber-200 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm font-semibold text-amber-700">
          Unpacking presentation slides...
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-3 min-h-0">
          {/* Slide Thumbnails */}
          <div className="md:col-span-3 overflow-auto space-y-2 pr-1">
            {slides.map((s, idx) => (
              <button
                key={s.index}
                type="button"
                onClick={() => setCurrent(idx)}
                className={`w-full text-left rounded-2xl p-3 border-2 transition ${
                  idx === current
                    ? 'bg-amber-100/80 border-amber-400 shadow-sm'
                    : 'bg-white border-amber-100 hover:bg-amber-50'
                }`}
              >
                <div className="text-xs font-extrabold text-amber-700">Slide {idx + 1}</div>
                <div className="text-xs font-bold text-slate-800 truncate mt-0.5">{s.title}</div>
              </button>
            ))}
          </div>

          {/* Slide Stage */}
          <div className="md:col-span-9 flex flex-col gap-3 overflow-auto">
            {active && (
              <>
                <div className="rounded-3xl border-2 border-amber-200 bg-gradient-to-br from-white via-amber-50/40 to-sky-50/50 p-7 md:p-10 shadow-sm min-h-[260px] flex flex-col justify-center">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 mb-2">
                    Slide {current + 1}
                  </div>
                  <h3 className="text-xl md:text-2xl font-extrabold text-indigo-950 mb-4">
                    {active.title}
                  </h3>
                  {active.bullets.length > 0 ? (
                    <ul className="space-y-2.5 text-sm md:text-base text-slate-700">
                      {active.bullets.map((b, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-amber-400 mt-2 shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-500 italic">Title slide</p>
                  )}
                </div>

                {active.notes && (
                  <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 text-xs text-indigo-950 flex items-start gap-2.5">
                    <StickyNote className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold mb-0.5">Speaker Notes</div>
                      <p className="text-slate-700 leading-relaxed">{active.notes}</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
