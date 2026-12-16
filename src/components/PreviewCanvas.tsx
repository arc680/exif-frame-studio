import { Grid3X3 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ExportSettings, PhotoItem } from '../types';
import {
  calculateCanvasDimensions,
  calculatePreviewDisplaySize,
  renderFramedCanvas,
} from '../utils/canvasRenderer';

interface PreviewCanvasProps {
  photo: PhotoItem;
  exportSettings: ExportSettings;
  batchAutoAspectRatio: number;
}

export function PreviewCanvas({
  photo,
  exportSettings,
  batchAutoAspectRatio,
}: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [isRendering, setIsRendering] = useState(false);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [showGridGuide, setShowGridGuide] = useState(false);

  // コンテナのサイズ変化を追従してプレビュー表示サイズを再計算する
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.floor(rect.width);
      const height = Math.floor(rect.height);
      setContainerSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Google Fonts のロード完了時に再描画をトリガーする
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsVersion((v) => v + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const exportDims = useMemo(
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

  const previewDims = useMemo(
    () =>
      calculateCanvasDimensions(
        photo.width,
        photo.height,
        photo.frameSettings,
        1080,
        batchAutoAspectRatio,
      ),
    [photo.width, photo.height, photo.frameSettings, batchAutoAspectRatio],
  );

  const displaySize = useMemo(
    () =>
      calculatePreviewDisplaySize(
        containerSize.width,
        containerSize.height,
        previewDims.width,
        previewDims.height,
      ),
    [containerSize.width, containerSize.height, previewDims.width, previewDims.height],
  );

  const isFourByFive =
    photo.frameSettings.layout !== 'overlay' &&
    (exportDims.effectiveRatio === '4:5' ||
      (exportDims.effectiveRatio === 'auto' &&
        Math.abs(exportDims.width / exportDims.height - 4 / 5) < 0.005));

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = photo.previewUrl;

    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      setIsRendering(true);
      try {
        await renderFramedCanvas(canvas, img, photo.exif, photo.frameSettings, {
          targetWidth: 1080,
          outputSharpen: exportSettings.outputSharpen,
          batchAutoAspectRatio,
          showGridSafeZoneGuide: showGridGuide,
        });
      } catch (err) {
        console.error('Preview render failed:', err);
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    if (img.complete && img.naturalWidth > 0) {
      draw();
    } else {
      img.onload = () => {
        draw();
      };
    }

    return () => {
      cancelled = true;
      img.onload = null;
    };
  }, [
    photo.id,
    photo.previewUrl,
    photo.exif,
    photo.frameSettings,
    exportSettings.outputSharpen,
    batchAutoAspectRatio,
    showGridGuide,
    fontsVersion,
  ]);

  const ratioBadge =
    photo.frameSettings.layout === 'overlay'
      ? 'Original（枠なし）'
      : photo.frameSettings.layout === 'mixed'
        ? exportDims.effectiveRatio === 'auto'
          ? '擬似Mixed（自動）'
          : `擬似Mixed（${exportDims.effectiveRatio}）`
        : exportDims.effectiveRatio === 'original'
          ? 'Original'
          : exportDims.effectiveRatio;

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-zinc-950 p-3 pb-10 sm:p-5 sm:pb-11">
      <div ref={containerRef} className="relative h-full w-full min-h-0 min-w-0">
        <div className="absolute inset-0 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            style={
              displaySize
                ? { width: `${displaySize.width}px`, height: `${displaySize.height}px` }
                : undefined
            }
            className="max-h-full max-w-full rounded-sm object-contain shadow-2xl ring-1 ring-white/10"
          />
        </div>
      </div>

      {/* 出力サイズ・比率バッジ */}
      <div className="pointer-events-none absolute bottom-2 left-3 flex items-center gap-1.5 rounded-full bg-zinc-900/85 px-2.5 py-1 text-[10px] font-medium text-zinc-300 backdrop-blur-sm ring-1 ring-white/10">
        <span>{ratioBadge}</span>
        <span className="text-zinc-600">•</span>
        <span>
          {exportDims.width} × {exportDims.height} px
        </span>
        {isRendering && <span className="ml-1 text-zinc-400">更新中…</span>}
      </div>

      {/* 4:5時のみ 3:4プロフィールグリッド切り抜きガイド切替 */}
      {isFourByFive && (
        <button
          type="button"
          onClick={() => setShowGridGuide((prev) => !prev)}
          title="プロフィール画面（3:4グリッド）での左右トリミング位置をプレビュー表示"
          className={`absolute right-3 bottom-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium backdrop-blur-sm ring-1 transition ${
            showGridGuide
              ? 'bg-amber-500/20 text-amber-200 ring-amber-400/50'
              : 'bg-zinc-900/85 text-zinc-400 ring-white/10 hover:text-zinc-200'
          }`}
        >
          <Grid3X3 className="h-3 w-3" />
          <span>3:4グリッド枠</span>
        </button>
      )}
    </div>
  );
}
