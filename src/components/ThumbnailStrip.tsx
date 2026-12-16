import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PhotoItem } from '../types';

interface ThumbnailStripProps {
  photos: PhotoItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: 'left' | 'right') => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: FileList) => void;
}

export function ThumbnailStrip({
  photos,
  selectedId,
  onSelect,
  onMove,
  onRemove,
  onAddFiles,
}: ThumbnailStripProps) {
  const addInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [scrollState, setScrollState] = useState({
    isOverflowing: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    const isOverflowing = scrollWidth > clientWidth + 1;
    const canScrollLeft = isOverflowing && scrollLeft > 1;
    const canScrollRight = isOverflowing && scrollLeft + clientWidth < scrollWidth - 1;

    setScrollState((prev) =>
      prev.isOverflowing === isOverflowing &&
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight
        ? prev
        : { isOverflowing, canScrollLeft, canScrollRight },
    );
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    updateScrollState();

    const handleScroll = () => updateScrollState();
    el.addEventListener('scroll', handleScroll, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
      return () => {
        el.removeEventListener('scroll', handleScroll);
        observer.disconnect();
      };
    }

    window.addEventListener('resize', updateScrollState);
    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, photos.length]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const target = itemRefs.current.get(selectedId);
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [selectedId, photos]);

  const scrollByDirection = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const step = Math.max(180, Math.floor(el.clientWidth * 0.6));
    el.scrollBy?.({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <div className="flex w-full min-w-0 shrink-0 items-center border-t border-zinc-800/80 bg-zinc-900/70">
      {scrollState.isOverflowing && (
        <button
          type="button"
          aria-label="左へスクロール"
          title="左へスクロール"
          disabled={!scrollState.canScrollLeft}
          onClick={() => scrollByDirection('left')}
          className="flex w-7 shrink-0 self-stretch items-center justify-center border-r border-zinc-800/80 bg-zinc-900/90 text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-default disabled:text-zinc-600 disabled:hover:bg-zinc-900/90"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      <div
        ref={scrollContainerRef}
        className="studio-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden px-3 py-2"
      >
        {photos.map((photo, idx) => {
          const isSelected = photo.id === selectedId;
          return (
            <div
              key={photo.id}
              ref={(el) => {
                if (el) {
                  itemRefs.current.set(photo.id, el);
                } else {
                  itemRefs.current.delete(photo.id);
                }
              }}
              className={`group relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border transition ${
                isSelected
                  ? 'border-zinc-100 ring-2 ring-zinc-100/30'
                  : 'border-zinc-700/80 opacity-75 hover:opacity-100'
              }`}
              onClick={() => onSelect(photo.id)}
            >
              <img
                src={photo.previewUrl}
                alt={photo.originalName}
                className="h-full w-full object-cover"
                loading="lazy"
              />

              {/* 連番バッジ */}
              <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] font-semibold text-zinc-200">
                {idx + 1}
              </span>

              {/* 削除ボタン */}
              <button
                type="button"
                title="削除"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(photo.id);
                }}
                className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-zinc-200 opacity-90 transition hover:bg-red-600 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>

              {/* 選択中アイテムのみ並び替えボタンを表示 */}
              {isSelected && photos.length > 1 && (
                <div className="absolute right-0.5 bottom-0.5 flex items-center gap-0.5">
                  {idx > 0 && (
                    <button
                      type="button"
                      title="左へ移動"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMove(photo.id, 'left');
                      }}
                      className="flex h-4 w-4 items-center justify-center rounded bg-black/80 text-zinc-100 hover:bg-zinc-700"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                  )}
                  {idx < photos.length - 1 && (
                    <button
                      type="button"
                      title="右へ移動"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMove(photo.id, 'right');
                      }}
                      className="flex h-4 w-4 items-center justify-center rounded bg-black/80 text-zinc-100 hover:bg-zinc-700"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* 末尾の追加ボタン */}
        <input
          ref={addInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.zip,application/zip"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          title="画像を追加"
          onClick={() => addInputRef.current?.click()}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-zinc-700 text-zinc-400 transition hover:border-zinc-500 hover:bg-zinc-800/60 hover:text-zinc-200"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {scrollState.isOverflowing && (
        <button
          type="button"
          aria-label="右へスクロール"
          title="右へスクロール"
          disabled={!scrollState.canScrollRight}
          onClick={() => scrollByDirection('right')}
          className="flex w-7 shrink-0 self-stretch items-center justify-center border-l border-zinc-800/80 bg-zinc-900/90 text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-default disabled:text-zinc-600 disabled:hover:bg-zinc-900/90"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
