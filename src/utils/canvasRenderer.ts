import {
  ASPECT_RATIO_OPTIONS,
  FONT_STACKS,
  MIXED_AUTO_MIN_RATIO,
  MIXED_BACKGROUND_HEX,
} from '../constants/defaults';
import type { EffectiveAspectRatio, ExifData, FrameSettings } from '../types';
import { formatShiftedDateTime } from './exif';

export interface CanvasRenderOptions {
  targetWidth: number;
  outputSharpen?: boolean;
  /** 擬似Mixedモード（自動最適化）で使用するバッチ統一アスペクト比 */
  batchAutoAspectRatio?: number;
  /** プレビュー専用：4:5選択時に3:4プロフィールグリッドでの左右クロップ位置を示すガイドを表示 */
  showGridSafeZoneGuide?: boolean;
}

export interface CanvasDimensions {
  width: number;
  height: number;
  effectiveRatio: EffectiveAspectRatio;
}

export interface ImagePlacementRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PreviewDisplaySize {
  width: number;
  height: number;
}

/**
 * コンテナの現在サイズに収まるようにキャンバスのアスペクト比を維持した表示サイズを算出する。
 */
export function calculatePreviewDisplaySize(
  containerWidth: number,
  containerHeight: number,
  canvasWidth: number,
  canvasHeight: number,
): PreviewDisplaySize | null {
  if (
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    !Number.isFinite(canvasWidth) ||
    !Number.isFinite(canvasHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    canvasWidth <= 0 ||
    canvasHeight <= 0
  ) {
    return null;
  }

  const ratio = canvasWidth / canvasHeight;
  let width = containerWidth;
  let height = containerWidth / ratio;

  if (height > containerHeight) {
    height = containerHeight;
    width = containerHeight * ratio;
  }

  return {
    width: Math.max(1, Math.floor(width)),
    height: Math.max(1, Math.floor(height)),
  };
}

const MAX_CANVAS_HEIGHT = 4096;

/**
 * ブラウザ出力を sRGB 色空間に統一して 2D コンテキストを取得する。
 */
export function getSrgb2DContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
    if (ctx) return ctx;
  } catch {
    // colorSpace オプション非対応ブラウザ向けフォールバック
  }
  return canvas.getContext('2d');
}

/**
 * バッチ内の画像群から「最も縦長のアスペクト比（上限 4:5 = 0.8）」を算出する。
 */
export function calculateBatchAutoAspectRatio(
  photos: ReadonlyArray<{ width: number; height: number }>,
): number {
  if (photos.length === 0) return MIXED_AUTO_MIN_RATIO;
  let minRatio = Infinity;
  for (const photo of photos) {
    const ratio = Math.max(1, photo.width) / Math.max(1, photo.height);
    if (ratio < minRatio) {
      minRatio = ratio;
    }
  }
  return Math.max(MIXED_AUTO_MIN_RATIO, minRatio);
}

/**
 * 擬似Mixedモードにおける画像の配置矩形を計算する。
 * 横写真・正方形・キャンバス比率以上の画像は左右余白 0px の横幅フルフィット、
 * キャンバスよりさらに縦長な画像はクロップを防ぐため高さ基準で中央配置する。
 */
export function calculateMixedImagePlacement(
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
): ImagePlacementRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeCanvasW = Math.max(1, canvasW);
  const safeCanvasH = Math.max(1, canvasH);

  const imgRatio = safeSrcW / safeSrcH;
  const canvasRatio = safeCanvasW / safeCanvasH;

  if (imgRatio >= canvasRatio) {
    const height = Math.min(safeCanvasH, Math.max(1, Math.round(safeCanvasW / imgRatio)));
    return {
      x: 0,
      y: Math.round((safeCanvasH - height) / 2),
      width: safeCanvasW,
      height,
    };
  }

  const width = Math.min(safeCanvasW, Math.max(1, Math.round(safeCanvasH * imgRatio)));
  return {
    x: Math.round((safeCanvasW - width) / 2),
    y: 0,
    width,
    height: safeCanvasH,
  };
}

export function getEffectiveAspectRatio(settings: FrameSettings): EffectiveAspectRatio {
  if (settings.layout === 'overlay') return 'original';
  if (settings.layout === 'mixed') return settings.mixedAspectRatio;
  return settings.aspectRatio;
}

export function calculateCanvasDimensions(
  imgW: number,
  imgH: number,
  settings: FrameSettings,
  targetWidth: number,
  batchAutoAspectRatio?: number,
): CanvasDimensions {
  const effectiveRatio = getEffectiveAspectRatio(settings);
  const safeImgW = Math.max(1, imgW);
  const safeImgH = Math.max(1, imgH);

  if (effectiveRatio === 'auto') {
    const ratio =
      typeof batchAutoAspectRatio === 'number' &&
      Number.isFinite(batchAutoAspectRatio) &&
      batchAutoAspectRatio > 0
        ? Math.max(MIXED_AUTO_MIN_RATIO, batchAutoAspectRatio)
        : Math.max(MIXED_AUTO_MIN_RATIO, safeImgW / safeImgH);
    return {
      width: targetWidth,
      height: Math.min(MAX_CANVAS_HEIGHT, Math.max(1, Math.round(targetWidth / ratio))),
      effectiveRatio: 'auto',
    };
  }

  if (effectiveRatio !== 'original') {
    const option = ASPECT_RATIO_OPTIONS.find((opt) => opt.value === effectiveRatio);
    const ratio = option?.ratio ?? 3 / 4;
    return {
      width: targetWidth,
      height: Math.max(1, Math.round(targetWidth / ratio)),
      effectiveRatio,
    };
  }

  if (settings.layout === 'overlay') {
    const rawHeight = Math.round(targetWidth * (safeImgH / safeImgW));
    return {
      width: targetWidth,
      height: Math.min(MAX_CANVAS_HEIGHT, Math.max(1, rawHeight)),
      effectiveRatio,
    };
  }

  // Original + Classic / Minimal: 横幅targetWidthに対し左右余白・下部テキスト余白を含めた高さを算出
  const sidePad = Math.round(targetWidth * (settings.paddingPercent / 100));
  const innerW = Math.max(1, targetWidth - sidePad * 2);
  const photoH = Math.round(innerW * (safeImgH / safeImgW));
  const topPad = sidePad;
  const bottomPad =
    settings.layout === 'classic'
      ? Math.max(Math.round(sidePad * 2.1), Math.round(targetWidth * 0.13))
      : settings.frameShowExif
        ? Math.max(sidePad, Math.round(targetWidth * 0.085))
        : sidePad;

  return {
    width: targetWidth,
    height: Math.min(MAX_CANVAS_HEIGHT, Math.max(1, topPad + photoH + bottomPad)),
    effectiveRatio,
  };
}

/**
 * 縮小率が大きい場合にジャギー・モアレを抑えるステップダウン高品位縮小。
 */
export function drawImageStepped(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const targetW = Math.max(1, Math.round(dw));
  const targetH = Math.max(1, Math.round(dh));

  if (srcW <= targetW * 2 && srcH <= targetH * 2) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, dx, dy, dw, dh);
    return;
  }

  let currentCanvas: HTMLCanvasElement | null = null;
  let currW = srcW;
  let currH = srcH;
  let currSource: CanvasImageSource = source;

  try {
    while (currW * 0.5 > targetW && currH * 0.5 > targetH) {
      const nextW = Math.max(targetW, Math.floor(currW * 0.5));
      const nextH = Math.max(targetH, Math.floor(currH * 0.5));

      const stepCanvas = document.createElement('canvas');
      stepCanvas.width = nextW;
      stepCanvas.height = nextH;
      const stepCtx = getSrgb2DContext(stepCanvas);
      if (!stepCtx) break;

      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(currSource, 0, 0, currW, currH, 0, 0, nextW, nextH);

      if (currentCanvas) {
        currentCanvas.width = 0;
        currentCanvas.height = 0;
      }
      currentCanvas = stepCanvas;
      currSource = stepCanvas;
      currW = nextW;
      currH = nextH;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(currSource, 0, 0, currW, currH, dx, dy, dw, dh);
  } finally {
    if (currentCanvas) {
      currentCanvas.width = 0;
      currentCanvas.height = 0;
    }
  }
}

/**
 * 縮小後の写真領域に対して軽いアンシャープマスク（3x3）を適用する。
 */
export function applyUnsharpMask(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  amount = 0.25,
): void {
  const rx = Math.max(0, Math.round(x));
  const ry = Math.max(0, Math.round(y));
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));

  if (rw < 3 || rh < 3) return;

  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const src = imgData.data;
  const out = new Uint8ClampedArray(src.length);

  // 端1pxはそのままコピー
  out.set(src);

  const stride = rw * 4;
  for (let py = 1; py < rh - 1; py++) {
    const rowOffset = py * stride;
    for (let px = 1; px < rw - 1; px++) {
      const idx = rowOffset + px * 4;
      for (let c = 0; c < 3; c++) {
        const i = idx + c;
        const blur =
          (src[i - stride - 4] +
            src[i - stride] * 2 +
            src[i - stride + 4] +
            src[i - 4] * 2 +
            src[i] * 4 +
            src[i + 4] * 2 +
            src[i + stride - 4] +
            src[i + stride] * 2 +
            src[i + stride + 4]) /
          16;
        const sharpened = src[i] + amount * (src[i] - blur);
        out[i] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
      }
      out[idx + 3] = src[idx + 3];
    }
  }

  imgData.data.set(out);
  ctx.putImageData(imgData, rx, ry);
}

function fitTextFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseSize: number,
  minSize: number,
  maxWidth: number,
  weight: string,
  fontStack: string,
): number {
  ctx.font = `${weight} ${baseSize}px ${fontStack}`;
  const measured = ctx.measureText(text).width;
  if (measured <= maxWidth || measured === 0) {
    return baseSize;
  }
  const scaled = Math.floor((baseSize * maxWidth) / measured);
  return Math.max(minSize, scaled);
}

interface TextLines {
  primaryLine: string;
  secondaryLine: string;
  overlayLines: string[];
}

export function buildExifTextLines(exif: ExifData, settings: FrameSettings): TextLines {
  const isExifEnabled =
    settings.layout === 'mixed' ? settings.mixedShowExif : settings.frameShowExif;
  if (!isExifEnabled) {
    return { primaryLine: '', secondaryLine: '', overlayLines: [] };
  }

  const cameraParts: string[] = [];
  if (settings.showCameraLens) {
    if (exif.makeModel) cameraParts.push(exif.makeModel);
    if (exif.lensModel) cameraParts.push(exif.lensModel);
  }
  const cameraLensText = cameraParts.join('  ·  ');

  const exposureParts: string[] = [];
  if (settings.showSettings) {
    if (exif.focalLength) {
      if (settings.showFocalLength35mm && exif.focalLength35mm && exif.focalLength35mm !== exif.focalLength) {
        exposureParts.push(`${exif.focalLength} (${exif.focalLength35mm})`);
      } else {
        exposureParts.push(exif.focalLength);
      }
    } else if (settings.showFocalLength35mm && exif.focalLength35mm) {
      exposureParts.push(exif.focalLength35mm);
    }
    if (exif.fNumber) exposureParts.push(exif.fNumber);
    if (exif.exposureTime) exposureParts.push(exif.exposureTime);
    if (exif.iso) exposureParts.push(exif.iso);
  }
  const exposureText = exposureParts.join('  ');

  let dateText = '';
  if (settings.showDate) {
    if (exif.manualDateText && exif.manualDateText.trim().length > 0) {
      dateText = exif.manualDateText.trim();
    } else {
      dateText = formatShiftedDateTime(
        exif.rawDateTime,
        exif.timezoneOffsetMinutes,
        settings.showTime,
      );
    }
  }

  const signature = settings.customSignature.trim();

  // Classic / Minimal 用：行1（機材＋署名） / 行2（撮影設定＋日付）
  const primaryParts = [cameraLensText, signature].filter(Boolean);
  const primaryLine = primaryParts.join('   |   ');

  const secondaryParts = [exposureText, dateText].filter(Boolean);
  const secondaryLine = secondaryParts.join('   ·   ');

  // Overlay 用：読みやすく縦積み
  const overlayLines = [cameraLensText, exposureText, dateText, signature].filter(Boolean);

  return { primaryLine, secondaryLine, overlayLines };
}

function getSourceDimensions(
  source: ImageBitmap | HTMLImageElement,
): { width: number; height: number } {
  if ('naturalWidth' in source) {
    return {
      width: source.naturalWidth || source.width,
      height: source.naturalHeight || source.height,
    };
  }
  return { width: source.width, height: source.height };
}

export async function renderFramedCanvas(
  canvas: HTMLCanvasElement,
  source: ImageBitmap | HTMLImageElement,
  exif: ExifData,
  frameSettings: FrameSettings,
  options: CanvasRenderOptions,
): Promise<CanvasDimensions> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);
    } catch {
      // フォント待機失敗時はフォールバックフォントで描画続行
    }
  }

  const { width: srcW, height: srcH } = getSourceDimensions(source);
  const dims = calculateCanvasDimensions(
    srcW,
    srcH,
    frameSettings,
    options.targetWidth,
    options.batchAutoAspectRatio,
  );

  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = getSrgb2DContext(canvas);
  if (!ctx) {
    throw new Error('Canvas 2Dコンテキストを取得できませんでした');
  }

  const scaleFactor = dims.width / 1080;
  const fontStack = FONT_STACKS[frameSettings.fontFamily];
  const lines = buildExifTextLines(exif, frameSettings);

  if (frameSettings.layout === 'overlay') {
    drawOverlayLayout(
      ctx,
      source,
      srcW,
      srcH,
      dims.width,
      dims.height,
      scaleFactor,
      fontStack,
      frameSettings,
      lines,
      Boolean(options.outputSharpen),
    );
    return dims;
  }

  const isFourByFiveCanvas =
    dims.effectiveRatio === '4:5' ||
    (dims.effectiveRatio === 'auto' && Math.abs(dims.width / dims.height - 4 / 5) < 0.005);

  if (frameSettings.layout === 'mixed') {
    drawMixedLayout(
      ctx,
      source,
      srcW,
      srcH,
      dims.width,
      dims.height,
      scaleFactor,
      fontStack,
      frameSettings,
      lines,
      Boolean(options.outputSharpen),
    );

    if (options.showGridSafeZoneGuide && isFourByFiveCanvas) {
      drawGridSafeZoneGuide(
        ctx,
        dims.width,
        dims.height,
        scaleFactor,
        frameSettings.mixedBackground === 'black' ? 'dark' : 'light',
      );
    }
    return dims;
  }

  drawFramedLayout(
    ctx,
    source,
    srcW,
    srcH,
    dims.width,
    dims.height,
    scaleFactor,
    fontStack,
    frameSettings,
    lines,
    Boolean(options.outputSharpen),
  );

  if (options.showGridSafeZoneGuide && isFourByFiveCanvas) {
    drawGridSafeZoneGuide(ctx, dims.width, dims.height, scaleFactor, frameSettings.theme);
  }

  return dims;
}

function drawFramedLayout(
  ctx: CanvasRenderingContext2D,
  source: ImageBitmap | HTMLImageElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  scale: number,
  fontStack: string,
  settings: FrameSettings,
  lines: TextLines,
  outputSharpen: boolean,
): void {
  const isDark = settings.theme === 'dark';
  const bgColor = isDark ? '#111111' : '#FFFFFF';
  const primaryColor = isDark ? '#F4F4F5' : '#18181B';
  const secondaryColor = isDark ? '#A1A1AA' : '#71717A';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const hasText = Boolean(lines.primaryLine || lines.secondaryLine);
  const sidePad = Math.round(canvasW * (settings.paddingPercent / 100));
  const topPad = sidePad;

  let bottomPad = sidePad;
  if (settings.layout === 'classic') {
    bottomPad = Math.max(Math.round(sidePad * 2.1), Math.round(132 * scale));
  } else if (hasText) {
    bottomPad = Math.max(sidePad, Math.round(92 * scale));
  }

  const availW = Math.max(1, canvasW - sidePad * 2);
  const availH = Math.max(1, canvasH - topPad - bottomPad);

  const imgRatio = srcW / srcH;
  const availRatio = availW / availH;

  let drawW: number;
  let drawH: number;
  if (imgRatio > availRatio) {
    drawW = availW;
    drawH = availW / imgRatio;
  } else {
    drawH = availH;
    drawW = availH * imgRatio;
  }

  const drawX = Math.round(sidePad + (availW - drawW) / 2);
  const drawY = Math.round(topPad + (availH - drawH) / 2);
  const roundedW = Math.max(1, Math.round(drawW));
  const roundedH = Math.max(1, Math.round(drawH));

  // ドロップシャドウ（Dark時は対になる淡い光彩＋微細な境界線）
  if (settings.dropShadow) {
    ctx.save();
    if (isDark) {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.14)';
      ctx.shadowBlur = Math.round(24 * scale);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
      ctx.shadowBlur = Math.round(28 * scale);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(10 * scale);
    }
    ctx.fillStyle = isDark ? '#18181b' : '#ffffff';
    ctx.fillRect(drawX, drawY, roundedW, roundedH);
    ctx.restore();
  }

  drawImageStepped(ctx, source, srcW, srcH, drawX, drawY, roundedW, roundedH);

  if (outputSharpen) {
    applyUnsharpMask(ctx, drawX, drawY, roundedW, roundedH, 0.24);
  }

  if (settings.dropShadow && isDark) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = Math.max(1, Math.round(1.2 * scale));
    ctx.strokeRect(drawX + 0.5, drawY + 0.5, roundedW - 1, roundedH - 1);
    ctx.restore();
  }

  if (!hasText) return;

  // テキストは写真下端からキャンバス下端までの中央に配置
  const footerTop = Math.max(drawY + roundedH, canvasH - bottomPad);
  const footerCenterY = footerTop + (canvasH - footerTop) / 2;
  const maxTextWidth = Math.max(120, canvasW - Math.max(sidePad * 2, Math.round(72 * scale)));

  drawCenteredFooterExifText(
    ctx,
    canvasW,
    footerCenterY,
    maxTextWidth,
    scale,
    fontStack,
    lines,
    primaryColor,
    secondaryColor,
    settings.layout === 'classic',
  );
}

function drawCenteredFooterExifText(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  centerY: number,
  maxTextWidth: number,
  scale: number,
  fontStack: string,
  lines: TextLines,
  primaryColor: string,
  secondaryColor: string,
  useClassicSizes: boolean,
): void {
  const basePrimarySize = useClassicSizes ? Math.round(23 * scale) : Math.round(19 * scale);
  const baseSecondarySize = useClassicSizes ? Math.round(18 * scale) : Math.round(16 * scale);
  const minPrimarySize = Math.round(12 * scale);
  const minSecondarySize = Math.round(11 * scale);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (lines.primaryLine && lines.secondaryLine) {
    const gap = Math.round(14 * scale);
    const pSize = fitTextFontSize(
      ctx,
      lines.primaryLine,
      basePrimarySize,
      minPrimarySize,
      maxTextWidth,
      '600',
      fontStack,
    );
    const sSize = fitTextFontSize(
      ctx,
      lines.secondaryLine,
      baseSecondarySize,
      minSecondarySize,
      maxTextWidth,
      '400',
      fontStack,
    );

    const pY = centerY - (sSize + gap) * 0.36;
    const sY = centerY + (pSize + gap) * 0.42;

    ctx.font = `600 ${pSize}px ${fontStack}`;
    ctx.fillStyle = primaryColor;
    ctx.fillText(lines.primaryLine, canvasW / 2, pY);

    ctx.font = `400 ${sSize}px ${fontStack}`;
    ctx.fillStyle = secondaryColor;
    ctx.fillText(lines.secondaryLine, canvasW / 2, sY);
  } else {
    const singleLine = lines.primaryLine || lines.secondaryLine;
    const isPrimaryOnly = Boolean(lines.primaryLine);
    const size = fitTextFontSize(
      ctx,
      singleLine,
      isPrimaryOnly ? basePrimarySize : baseSecondarySize,
      minSecondarySize,
      maxTextWidth,
      isPrimaryOnly ? '600' : '400',
      fontStack,
    );
    ctx.font = `${isPrimaryOnly ? '600' : '400'} ${size}px ${fontStack}`;
    ctx.fillStyle = isPrimaryOnly ? primaryColor : secondaryColor;
    ctx.fillText(singleLine, canvasW / 2, centerY);
  }

  ctx.restore();
}

function drawMixedLayout(
  ctx: CanvasRenderingContext2D,
  source: ImageBitmap | HTMLImageElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  scale: number,
  fontStack: string,
  settings: FrameSettings,
  lines: TextLines,
  outputSharpen: boolean,
): void {
  const isBlackBg = settings.mixedBackground === 'black';
  ctx.fillStyle = MIXED_BACKGROUND_HEX[settings.mixedBackground];
  ctx.fillRect(0, 0, canvasW, canvasH);

  const rect = calculateMixedImagePlacement(srcW, srcH, canvasW, canvasH);
  drawImageStepped(ctx, source, srcW, srcH, rect.x, rect.y, rect.width, rect.height);

  if (outputSharpen) {
    applyUnsharpMask(ctx, rect.x, rect.y, rect.width, rect.height, 0.24);
  }

  const hasText = Boolean(lines.primaryLine || lines.secondaryLine);
  if (!settings.mixedShowExif || !hasText) return;

  const bottomSpace = canvasH - (rect.y + rect.height);
  const maxTextWidth = Math.max(120, canvasW - Math.round(72 * scale));

  if (bottomSpace >= Math.round(72 * scale)) {
    const centerY = rect.y + rect.height + bottomSpace / 2;
    const primaryColor = isBlackBg ? '#F4F4F5' : '#18181B';
    const secondaryColor = isBlackBg ? '#A1A1AA' : '#71717A';
    drawCenteredFooterExifText(
      ctx,
      canvasW,
      centerY,
      maxTextWidth,
      scale,
      fontStack,
      lines,
      primaryColor,
      secondaryColor,
      false,
    );
    return;
  }

  // 下部余白が狭い／ない場合は画像下端に控えめなグラデーション帯を重ねて中央配置
  const gradHeight = Math.round(Math.min(canvasH * 0.2, 140 * scale));
  ctx.save();
  const grad = ctx.createLinearGradient(0, canvasH - gradHeight, 0, canvasH);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, canvasH - gradHeight, canvasW, gradHeight);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = Math.round(8 * scale);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(2 * scale);

  const overlayCenterY = canvasH - Math.round(42 * scale);
  drawCenteredFooterExifText(
    ctx,
    canvasW,
    overlayCenterY,
    maxTextWidth,
    scale,
    fontStack,
    lines,
    'rgba(255, 255, 255, 0.96)',
    'rgba(255, 255, 255, 0.84)',
    false,
  );
  ctx.restore();
}

function drawOverlayLayout(
  ctx: CanvasRenderingContext2D,
  source: ImageBitmap | HTMLImageElement,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  scale: number,
  fontStack: string,
  settings: FrameSettings,
  lines: TextLines,
  outputSharpen: boolean,
): void {
  drawImageStepped(ctx, source, srcW, srcH, 0, 0, canvasW, canvasH);

  if (outputSharpen) {
    applyUnsharpMask(ctx, 0, 0, canvasW, canvasH, 0.24);
  }

  if (lines.overlayLines.length === 0) return;

  const isBottom = settings.overlayPosition.startsWith('bottom');
  const isRight = settings.overlayPosition.endsWith('right');

  // 端の視認性確保用・控えめなグラデーション帯
  const gradHeight = Math.round(Math.min(canvasH * 0.26, 200 * scale));
  ctx.save();
  const grad = isBottom
    ? ctx.createLinearGradient(0, canvasH - gradHeight, 0, canvasH)
    : ctx.createLinearGradient(0, 0, 0, gradHeight);

  if (isBottom) {
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, canvasH - gradHeight, canvasW, gradHeight);
  } else {
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, gradHeight);
  }
  ctx.restore();

  const margin = Math.round(Math.max(24 * scale, Math.min(canvasW, canvasH) * 0.036));
  const maxTextWidth = Math.max(160, canvasW - margin * 2);
  const baseLineSize = Math.round(16 * scale);
  const subLineSize = Math.round(13 * scale);
  const minLineSize = Math.round(10 * scale);
  const lineGap = Math.round(6 * scale);

  const fontSpecs = lines.overlayLines.map((text, index) => {
    const isFirst = index === 0;
    const baseSize = isFirst ? baseLineSize : subLineSize;
    const weight = isFirst ? '600' : '400';
    const size = fitTextFontSize(
      ctx,
      text,
      baseSize,
      minLineSize,
      maxTextWidth,
      weight,
      fontStack,
    );
    return {
      text,
      size,
      weight,
      color: isFirst ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.86)',
    };
  });

  ctx.save();
  ctx.textAlign = isRight ? 'right' : 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = Math.round(10 * scale);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(2 * scale);

  const anchorX = isRight ? canvasW - margin : margin;

  if (isBottom) {
    ctx.textBaseline = 'bottom';
    let currentY = canvasH - margin;
    for (let i = fontSpecs.length - 1; i >= 0; i--) {
      const spec = fontSpecs[i];
      ctx.font = `${spec.weight} ${spec.size}px ${fontStack}`;
      ctx.fillStyle = spec.color;
      ctx.fillText(spec.text, anchorX, currentY);
      currentY -= spec.size + lineGap;
    }
  } else {
    ctx.textBaseline = 'top';
    let currentY = margin;
    for (const spec of fontSpecs) {
      ctx.font = `${spec.weight} ${spec.size}px ${fontStack}`;
      ctx.fillStyle = spec.color;
      ctx.fillText(spec.text, anchorX, currentY);
      currentY += spec.size + lineGap;
    }
  }

  ctx.restore();
}

/**
 * プレビュー専用：4:5画像をInstagramの3:4プロフィールグリッドで表示した際に
 * トリミングされる左右各3.125%のラインを視覚化する。
 */
function drawGridSafeZoneGuide(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  scale: number,
  theme: FrameSettings['theme'],
): void {
  const cropW = canvasW * 0.03125;

  ctx.save();
  ctx.fillStyle = theme === 'dark' ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.09)';
  ctx.fillRect(0, 0, cropW, canvasH);
  ctx.fillRect(canvasW - cropW, 0, cropW, canvasH);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
  ctx.setLineDash([Math.round(10 * scale), Math.round(7 * scale)]);

  ctx.beginPath();
  ctx.moveTo(cropW, 0);
  ctx.lineTo(cropW, canvasH);
  ctx.moveTo(canvasW - cropW, 0);
  ctx.lineTo(canvasW - cropW, canvasH);
  ctx.stroke();
  ctx.restore();
}
