import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useRef } from 'react';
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

  return (
    <div className="flex h-[74px] shrink-0 items-center gap-2 overflow-x-auto border-t border-zinc-800/80 bg-zinc-900/70 px-3 py-1.5 no-scrollbar">
      {photos.map((photo, idx) => {
        const isSelected = photo.id === selectedId;
        return (
          <div
            key={photo.id}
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
  );
}
