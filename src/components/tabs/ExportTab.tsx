import { Download, FileArchive, Info, Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { JPEG_QUALITY_MAX, JPEG_QUALITY_MIN } from '../../constants/defaults';
import type { ExportSettings, PhotoItem, TargetWidth } from '../../types';
import { calculateCanvasDimensions } from '../../utils/canvasRenderer';
import { buildExportFilename, exportAllAsZip, exportSinglePhoto } from '../../utils/exporter';

interface ExportTabProps {
  photo: PhotoItem;
  photos: PhotoItem[];
  exportSettings: ExportSettings;
  batchAutoAspectRatio: number;
  onChange: (patch: Partial<ExportSettings>) => void;
}

export function ExportTab({
  photo,
  photos,
  exportSettings,
  batchAutoAspectRatio,
  onChange,
}: ExportTabProps) {
  const [isExportingSingle, setIsExportingSingle] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const dims = useMemo(
    () =>
      calculateCanvasDimensions(
        photo.width,
        photo.height,
        photo.frameSettings,
        exportSettings.targetWidth,
        batchAutoAspectRatio,
      ),
    [
      photo.width,
      photo.height,
      photo.frameSettings,
      exportSettings.targetWidth,
      batchAutoAspectRatio,
    ],
  );

  const isBatchSizeUniform = useMemo(() => {
    if (photos.length <= 1) return false;
    return photos.every((item) => {
      const itemDims = calculateCanvasDimensions(
        item.width,
        item.height,
        item.frameSettings,
        exportSettings.targetWidth,
        batchAutoAspectRatio,
      );
      return itemDims.width === dims.width && itemDims.height === dims.height;
    });
  }, [photos, dims.width, dims.height, exportSettings.targetWidth, batchAutoAspectRatio]);

  const singleFileName = useMemo(
    () => buildExportFilename(photo.originalName),
    [photo.originalName],
  );

  const clampedJpegQuality = Math.min(
    JPEG_QUALITY_MAX,
    Math.max(JPEG_QUALITY_MIN, exportSettings.jpegQuality),
  );

  const handleSingleExport = async () => {
    setExportError(null);
    setIsExportingSingle(true);
    try {
      await exportSinglePhoto(photo, exportSettings, photos);
    } catch (err) {
      console.error(err);
      setExportError('書き出し中にエラーが発生しました。');
    } finally {
      setIsExportingSingle(false);
    }
  };

  const handleZipExport = async () => {
    setExportError(null);
    setZipProgress({ current: 0, total: photos.length });
    try {
      await exportAllAsZip(photos, exportSettings, (current, total) => {
        setZipProgress({ current, total });
      });
    } catch (err) {
      console.error(err);
      setExportError('ZIP一括書き出し中にエラーが発生しました。');
    } finally {
      setZipProgress(null);
    }
  };

  const isBusy = isExportingSingle || zipProgress !== null;

  return (
    <div className="space-y-4 pb-4">
      {/* 出力解像度 */}
      <section className="space-y-2">
        <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          出力解像度（横幅）
        </label>
        <div className="grid grid-cols-2 gap-2">
          {([1080, 1440] as TargetWidth[]).map((w) => {
            const active = exportSettings.targetWidth === w;
            return (
              <button
                key={w}
                type="button"
                onClick={() => onChange({ targetWidth: w })}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold">{w}px</div>
                <div className="text-[10px] opacity-75">
                  {w === 1080 ? '標準・Instagram最適' : '高精細モード'}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] leading-relaxed text-zinc-400">
          ※ 1440px は PCブラウザ投稿・高精細保存向けです。モバイルアプリ投稿時は 1080px へ再圧縮される場合があります。
        </p>
      </section>

      {/* JPEG品質 & 出力シャープネス */}
      <section className="space-y-3 rounded-xl border border-zinc-800/90 bg-zinc-950/40 p-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-300">JPEG品質（sRGB / 85〜90%）</span>
            <span className="font-mono text-zinc-400">
              {Math.round(clampedJpegQuality * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={JPEG_QUALITY_MIN}
            max={JPEG_QUALITY_MAX}
            step={0.01}
            value={clampedJpegQuality}
            onChange={(e) => onChange({ jpegQuality: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between pt-1">
          <div>
            <div className="text-xs font-medium text-zinc-300">出力シャープネス</div>
            <div className="text-[10px] text-zinc-500">縮小後の輪郭をわずかに強調（OFF推奨）</div>
          </div>
          <input
            type="checkbox"
            checked={exportSettings.outputSharpen}
            onChange={(e) => onChange({ outputSharpen: e.target.checked })}
            className="h-4 w-4 accent-zinc-100"
          />
        </label>
      </section>

      {/* 書き出し情報サマリー */}
      <div className="space-y-1 rounded-xl bg-zinc-950/60 px-3 py-2 text-xs text-zinc-400">
        <div className="flex items-center justify-between">
          <span>出力サイズ（選択中）</span>
          <span className="font-mono font-medium text-zinc-200">
            {dims.width} × {dims.height} px
          </span>
        </div>
        {isBatchSizeUniform && (
          <div className="flex items-center justify-between text-[10px] text-emerald-400/90">
            <span>バッチ出力サイズ</span>
            <span>全{photos.length}枚 同一サイズ統一</span>
          </div>
        )}
      </div>

      {exportError && (
        <div className="rounded-lg border border-red-900/70 bg-red-950/50 px-3 py-2 text-xs text-red-200">
          {exportError}
        </div>
      )}

      {/* ダウンロードボタン群 */}
      <div className="space-y-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={handleSingleExport}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isExportingSingle ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span className="truncate px-2">この画像を保存（{singleFileName}）</span>
        </button>

        {photos.length > 1 && (
          <button
            type="button"
            disabled={isBusy}
            onClick={handleZipExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {zipProgress !== null ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileArchive className="h-4 w-4" />
            )}
            <span>
              {zipProgress !== null
                ? `ZIP生成中…（${zipProgress.current} / ${zipProgress.total}枚）`
                : `すべてZIPで一括保存（${photos.length}枚）`}
            </span>
          </button>
        )}

        {zipProgress !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-zinc-100 transition-all duration-200"
              style={{
                width: `${
                  zipProgress.total > 0
                    ? Math.round((zipProgress.current / zipProgress.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        )}
      </div>

      {/* 投稿運用ヒント */}
      <div className="flex items-start gap-2 rounded-xl border border-zinc-800/70 bg-zinc-950/30 px-3 py-2 text-[10px] leading-relaxed text-zinc-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
        <div>
          Instagram投稿時は、1枚目選択後にプレビュー左下の比率アイコンで「元のサイズ」を選ぶと上下が切り抜かれません。iPhoneで写真アプリを経由せず投稿する場合はブラウザ版Instagram等をご利用ください。
        </div>
      </div>
    </div>
  );
}
