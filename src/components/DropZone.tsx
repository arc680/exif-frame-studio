import { FileArchive, ImagePlus, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';

interface DropZoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
}

export function DropZone({ onFilesSelected }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFilesSelected(e.dataTransfer.files);
          }
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
          isDragging
            ? 'border-zinc-300 bg-zinc-900/90'
            : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-600 hover:bg-zinc-900/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.zip,application/zip"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onFilesSelected(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-800 text-zinc-100 shadow-inner">
          <ImagePlus className="h-7 w-7" />
        </div>

        <h2 className="text-base font-semibold text-zinc-100 sm:text-lg">
          写真をドロップ、またはタップして選択
        </h2>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400 sm:text-sm">
          複数枚の画像や Google フォトからダウンロードした <strong className="text-zinc-200">.zip</strong>{' '}
          ファイルをそのまま読み込めます。
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-400">
          <span className="rounded-md bg-zinc-800/90 px-2.5 py-1">JPEG / PNG / WebP / HEIC</span>
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800/90 px-2.5 py-1">
            <FileArchive className="h-3 w-3" />
            ZIP一括展開
          </span>
        </div>

        <div className="mt-6 flex items-center gap-1.5 text-[11px] text-emerald-400/90">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>画像はサーバーへ送信されず、ブラウザ内のみで安全に処理されます</span>
        </div>
      </div>
    </div>
  );
}
