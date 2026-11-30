import { Camera, Plus, Trash2 } from 'lucide-react';
import { useRef } from 'react';

interface HeaderProps {
  photoCount: number;
  onAddFiles: (files: FileList) => void;
  onClearAll: () => void;
}

export function Header({ photoCount, onAddFiles, onClearAll }: HeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/90 bg-zinc-950/95 px-3 sm:px-4">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950">
          <Camera className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
            Exif Frame Studio
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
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
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700 active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>画像・ZIP追加</span>
        </button>

        {photoCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            title="すべての画像をクリア"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">全クリア</span>
          </button>
        )}
      </div>
    </header>
  );
}
