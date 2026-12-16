import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FRAME_SETTINGS,
  JPEG_QUALITY_MAX,
  JPEG_QUALITY_MIN,
  MIXED_AUTO_MIN_RATIO,
  MIXED_BACKGROUND_HEX,
  PADDING_MAX,
  PADDING_MIN,
} from '../../constants/defaults';
import type { ExifData, FrameSettings } from '../../types';
import {
  buildExifTextLines,
  calculateBatchAutoAspectRatio,
  calculateCanvasDimensions,
  calculateMixedImagePlacement,
  calculatePreviewDisplaySize,
  getEffectiveAspectRatio,
} from '../canvasRenderer';
import { buildExportFilename, stripExtension } from '../exporter';
import { ensureDecodableImageBlob } from '../fileLoader';
import { sanitizeExportSettings, sanitizeFrameSettings } from '../storage';

const mockHeic2Any = vi.fn();
vi.mock('heic2any', () => ({
  default: mockHeic2Any,
}));

describe('canvas dimensions and export filenames', () => {
  it('uses safe defaults for 4:5 feed and 3:4 profile grid compatibility', () => {
    expect(PADDING_MIN).toBe(5);
    expect(PADDING_MAX).toBe(10);
    expect(DEFAULT_FRAME_SETTINGS.aspectRatio).toBe('4:5');
    expect(DEFAULT_FRAME_SETTINGS.layout).toBe('minimal');
    expect(DEFAULT_FRAME_SETTINGS.paddingPercent).toBe(5);
    expect(DEFAULT_FRAME_SETTINGS.dropShadow).toBe(false);
  });

  it('calculates fixed aspect ratio dimensions for 1080px and 1440px widths', () => {
    const base: FrameSettings = { ...DEFAULT_FRAME_SETTINGS, layout: 'classic' };

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '3:4' }, 1080)).toEqual({
      width: 1080,
      height: 1440,
      effectiveRatio: '3:4',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '4:5' }, 1080)).toEqual({
      width: 1080,
      height: 1350,
      effectiveRatio: '4:5',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '1:1' }, 1440)).toEqual({
      width: 1440,
      height: 1440,
      effectiveRatio: '1:1',
    });

    expect(
      calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '1.91:1' }, 1080),
    ).toEqual({
      width: 1080,
      height: 565,
      effectiveRatio: '1.91:1',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '9:16' }, 1080)).toEqual({
      width: 1080,
      height: 1920,
      effectiveRatio: '9:16',
    });
  });

  it('forces original aspect ratio when layout is overlay', () => {
    const overlaySettings: FrameSettings = {
      ...DEFAULT_FRAME_SETTINGS,
      aspectRatio: '3:4',
      layout: 'overlay',
    };

    expect(getEffectiveAspectRatio(overlaySettings)).toBe('original');
    expect(calculateCanvasDimensions(6000, 4000, overlaySettings, 1080)).toEqual({
      width: 1080,
      height: 720,
      effectiveRatio: 'original',
    });
  });

  it('builds single and sequence export filenames cleanly', () => {
    expect(stripExtension('DSC_0012.JPG')).toBe('DSC_0012');
    expect(stripExtension('photo.2026.11.heic')).toBe('photo.2026.11');
    expect(buildExportFilename('DSC_0012.JPG')).toBe('DSC_0012_ig.jpg');
    expect(buildExportFilename('DSC_0012.JPG', 0, 5)).toBe('01_DSC_0012_ig.jpg');
    expect(buildExportFilename('DSC_0012.JPG', 9, 12)).toBe('10_DSC_0012_ig.jpg');
  });

  it('calculates preview display size fitting container while preserving aspect ratio', () => {
    // 幅制約ケース（横幅がボトルネック）
    expect(calculatePreviewDisplaySize(400, 800, 1080, 1350)).toEqual({
      width: 400,
      height: 500,
    });

    // 高さ制約ケース（高さがボトルネック）
    expect(calculatePreviewDisplaySize(1000, 500, 1080, 1350)).toEqual({
      width: 400,
      height: 500,
    });

    // 横長比率 1.91:1（1080 x 565）
    expect(calculatePreviewDisplaySize(600, 500, 1080, 565)).toEqual({
      width: 600,
      height: 313,
    });

    // 0・負値・非有限値は null を返す
    expect(calculatePreviewDisplaySize(0, 500, 1080, 1350)).toBeNull();
    expect(calculatePreviewDisplaySize(500, -10, 1080, 1350)).toBeNull();
    expect(calculatePreviewDisplaySize(500, 500, 0, 1350)).toBeNull();
    expect(calculatePreviewDisplaySize(Number.NaN, 500, 1080, 1350)).toBeNull();
  });
});

describe('pseudo-mixed mode layout and quality safeguards', () => {
  it('provides expected pseudo-mixed defaults and UI blending colors', () => {
    expect(DEFAULT_FRAME_SETTINGS.frameShowExif).toBe(true);
    expect(DEFAULT_FRAME_SETTINGS.mixedAspectRatio).toBe('auto');
    expect(DEFAULT_FRAME_SETTINGS.mixedBackground).toBe('black');
    expect(DEFAULT_FRAME_SETTINGS.mixedShowExif).toBe(false);
    expect(MIXED_BACKGROUND_HEX.black).toBe('#000000');
    expect(MIXED_BACKGROUND_HEX.white).toBe('#FFFFFF');
    expect(MIXED_AUTO_MIN_RATIO).toBe(0.8);
    expect(JPEG_QUALITY_MIN).toBe(0.85);
    expect(JPEG_QUALITY_MAX).toBe(0.9);
  });

  it('calculates batch auto aspect ratio clamped to 4:5 minimum', () => {
    // 空配列時は 4:5 (0.8)
    expect(calculateBatchAutoAspectRatio([])).toBe(0.8);

    // 3:2 (1.5) + 4:5 (0.8) -> 0.8
    expect(
      calculateBatchAutoAspectRatio([
        { width: 6000, height: 4000 },
        { width: 4000, height: 5000 },
      ]),
    ).toBeCloseTo(0.8, 5);

    // 3:2 (1.5) + 2:3 (0.667) -> 上限 4:5 (0.8) でクランプ
    expect(
      calculateBatchAutoAspectRatio([
        { width: 6000, height: 4000 },
        { width: 4000, height: 6000 },
      ]),
    ).toBe(0.8);

    // 16:9 (1.778) + 4:3 (1.333) -> 4/3
    expect(
      calculateBatchAutoAspectRatio([
        { width: 3840, height: 2160 },
        { width: 4000, height: 3000 },
      ]),
    ).toBeCloseTo(4 / 3, 5);

    // 3:2 (1.5) + 1:1 (1.0) -> 1.0
    expect(
      calculateBatchAutoAspectRatio([
        { width: 6000, height: 4000 },
        { width: 3000, height: 3000 },
      ]),
    ).toBe(1);
  });

  it('unifies canvas width and height across mixed orientation batches', () => {
    const mixedAuto: FrameSettings = {
      ...DEFAULT_FRAME_SETTINGS,
      layout: 'mixed',
      mixedAspectRatio: 'auto',
    };
    expect(getEffectiveAspectRatio(mixedAuto)).toBe('auto');

    const batchRatio = calculateBatchAutoAspectRatio([
      { width: 6000, height: 4000 }, // 3:2
      { width: 4000, height: 6000 }, // 2:3
      { width: 4000, height: 5000 }, // 4:5
    ]);

    const landscapeDims = calculateCanvasDimensions(6000, 4000, mixedAuto, 1080, batchRatio);
    const portrait23Dims = calculateCanvasDimensions(4000, 6000, mixedAuto, 1080, batchRatio);
    const portrait45Dims = calculateCanvasDimensions(4000, 5000, mixedAuto, 1080, batchRatio);

    expect(landscapeDims).toEqual({ width: 1080, height: 1350, effectiveRatio: 'auto' });
    expect(portrait23Dims).toEqual(landscapeDims);
    expect(portrait45Dims).toEqual(landscapeDims);

    // 固定比率 (4:5 / 3:4 / 1:1)
    expect(
      calculateCanvasDimensions(
        6000,
        4000,
        { ...mixedAuto, mixedAspectRatio: '4:5' },
        1080,
        batchRatio,
      ),
    ).toEqual({ width: 1080, height: 1350, effectiveRatio: '4:5' });

    expect(
      calculateCanvasDimensions(
        6000,
        4000,
        { ...mixedAuto, mixedAspectRatio: '3:4' },
        1080,
        batchRatio,
      ),
    ).toEqual({ width: 1080, height: 1440, effectiveRatio: '3:4' });

    expect(
      calculateCanvasDimensions(
        6000,
        4000,
        { ...mixedAuto, mixedAspectRatio: '1:1' },
        1080,
        batchRatio,
      ),
    ).toEqual({ width: 1080, height: 1080, effectiveRatio: '1:1' });
  });

  it('places images with 0px horizontal padding for full-width fit and avoids cropping', () => {
    // 横写真 3:2 on 1080x1350 -> x: 0, width: 1080, height: 720, y: 315（上下のみ余白）
    expect(calculateMixedImagePlacement(6000, 4000, 1080, 1350)).toEqual({
      x: 0,
      y: 315,
      width: 1080,
      height: 720,
    });

    // 縦写真 4:5 on 1080x1350 -> 全面ぴったり
    expect(calculateMixedImagePlacement(4000, 5000, 1080, 1350)).toEqual({
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
    });

    // 縦写真 2:3 on 1080x1350 -> クロップなし高さ基準フィット
    expect(calculateMixedImagePlacement(4000, 6000, 1080, 1350)).toEqual({
      x: 90,
      y: 0,
      width: 900,
      height: 1350,
    });
  });

  it('sanitizes pseudo-mixed frame settings and clamps JPEG quality to 85-90%', () => {
    // 旧データ互換：新規フィールド欠損時はデフォルト値で補完
    const legacySanitized = sanitizeFrameSettings({ layout: 'classic', aspectRatio: '3:4' });
    expect(legacySanitized.frameShowExif).toBe(true);
    expect(legacySanitized.mixedAspectRatio).toBe('auto');
    expect(legacySanitized.mixedBackground).toBe('black');
    expect(legacySanitized.mixedShowExif).toBe(false);

    // 擬似Mixed設定・額縁Exif設定の保持
    const mixedSanitized = sanitizeFrameSettings({
      layout: 'mixed',
      frameShowExif: false,
      mixedAspectRatio: '1:1',
      mixedBackground: 'white',
      mixedShowExif: true,
    });
    expect(mixedSanitized.layout).toBe('mixed');
    expect(mixedSanitized.frameShowExif).toBe(false);
    expect(mixedSanitized.mixedAspectRatio).toBe('1:1');
    expect(mixedSanitized.mixedBackground).toBe('white');
    expect(mixedSanitized.mixedShowExif).toBe(true);

    // JPEG品質クランプ（0.85〜0.90）
    expect(sanitizeExportSettings({ jpegQuality: 0.7 }).jpegQuality).toBe(0.85);
    expect(sanitizeExportSettings({ jpegQuality: 0.95 }).jpegQuality).toBe(0.9);
    expect(sanitizeExportSettings({ jpegQuality: 0.88 }).jpegQuality).toBe(0.88);
  });

  it('controls Exif text output per mode via frameShowExif and mixedShowExif', () => {
    const sampleExif: ExifData = {
      makeModel: 'Nikon Z 6_2',
      lensModel: 'NIKKOR Z 35mm f/1.8 S',
      focalLength: '35mm',
      focalLength35mm: '35mm',
      fNumber: 'f/1.8',
      exposureTime: '1/250s',
      iso: 'ISO 100',
      rawDateTime: '2026-11-30T10:00:00',
      manualDateText: null,
      timezoneOffsetMinutes: 0,
    };

    // 額縁モード（classic / minimal / overlay）: frameShowExif=false なら空
    for (const layout of ['classic', 'minimal', 'overlay'] as const) {
      const disabled = buildExifTextLines(sampleExif, {
        ...DEFAULT_FRAME_SETTINGS,
        layout,
        frameShowExif: false,
      });
      expect(disabled).toEqual({ primaryLine: '', secondaryLine: '', overlayLines: [] });

      const enabled = buildExifTextLines(sampleExif, {
        ...DEFAULT_FRAME_SETTINGS,
        layout,
        frameShowExif: true,
      });
      expect(enabled.primaryLine).toContain('Nikon Z 6_2');
      expect(enabled.secondaryLine).toContain('f/1.8');
      expect(enabled.overlayLines.length).toBeGreaterThan(0);
    }

    // 擬似Mixedモード: mixedShowExif のみで制御（frameShowExif の影響を受けない）
    const mixedOff = buildExifTextLines(sampleExif, {
      ...DEFAULT_FRAME_SETTINGS,
      layout: 'mixed',
      frameShowExif: true,
      mixedShowExif: false,
    });
    expect(mixedOff).toEqual({ primaryLine: '', secondaryLine: '', overlayLines: [] });

    const mixedOn = buildExifTextLines(sampleExif, {
      ...DEFAULT_FRAME_SETTINGS,
      layout: 'mixed',
      frameShowExif: false,
      mixedShowExif: true,
    });
    expect(mixedOn.primaryLine).toContain('Nikon Z 6_2');
  });

  it('uses symmetric padding on Original + Minimal when frameShowExif is false', () => {
    // 1080px, padding 7% -> sidePad = 76, innerW = 928, 3:2 photoH = 619
    // frameShowExif=false -> topPad(76) + photoH(619) + bottomPad(76) = 771
    const noExifDims = calculateCanvasDimensions(
      6000,
      4000,
      {
        ...DEFAULT_FRAME_SETTINGS,
        layout: 'minimal',
        aspectRatio: 'original',
        paddingPercent: 7,
        frameShowExif: false,
      },
      1080,
    );
    expect(noExifDims).toEqual({ width: 1080, height: 771, effectiveRatio: 'original' });

    // frameShowExif=true -> bottomPad = max(76, round(1080 * 0.085)=92) -> 76 + 619 + 92 = 787
    const withExifDims = calculateCanvasDimensions(
      6000,
      4000,
      {
        ...DEFAULT_FRAME_SETTINGS,
        layout: 'minimal',
        aspectRatio: 'original',
        paddingPercent: 7,
        frameShowExif: true,
      },
      1080,
    );
    expect(withExifDims).toEqual({ width: 1080, height: 787, effectiveRatio: 'original' });
  });

  it('decodes HEIC directly to lossless PNG without intermediate JPEG compression', async () => {
    const fakePngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    mockHeic2Any.mockResolvedValueOnce(fakePngBlob);
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('no native heic')));

    try {
      const inputHeic = new Blob(['heic-bytes'], { type: 'image/heic' });
      const result = await ensureDecodableImageBlob(inputHeic, 'IMG_0001.HEIC');

      expect(mockHeic2Any).toHaveBeenCalledTimes(1);
      expect(mockHeic2Any).toHaveBeenCalledWith({
        blob: inputHeic,
        toType: 'image/png',
      });
      expect(result).toBe(fakePngBlob);
    } finally {
      vi.unstubAllGlobals();
      mockHeic2Any.mockReset();
    }
  });
});
