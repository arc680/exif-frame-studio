import {
  DEFAULT_EXPORT_SETTINGS,
  DEFAULT_FRAME_SETTINGS,
  JPEG_QUALITY_MAX,
  JPEG_QUALITY_MIN,
  PADDING_MAX,
  PADDING_MIN,
  STORAGE_KEY,
} from '../constants/defaults';
import type {
  AspectRatio,
  ColorTheme,
  ExportSettings,
  FontFamily,
  FrameSettings,
  LayoutStyle,
  MixedAspectRatio,
  MixedBackground,
  OverlayPosition,
  SavedStudioSettings,
} from '../types';

const VALID_ASPECT_RATIOS: AspectRatio[] = ['3:4', '4:5', '1:1', '1.91:1', '9:16', 'original'];
const VALID_MIXED_ASPECT_RATIOS: MixedAspectRatio[] = [
  'auto',
  '4:5',
  '3:4',
  '1:1',
  '1.91:1',
  '9:16',
];
const VALID_LAYOUTS: LayoutStyle[] = ['classic', 'minimal', 'overlay', 'mixed'];
const VALID_THEMES: ColorTheme[] = ['light', 'dark'];
const VALID_MIXED_BACKGROUNDS: MixedBackground[] = ['black', 'white'];
const VALID_OVERLAY_POSITIONS: OverlayPosition[] = [
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
];
const VALID_FONTS: FontFamily[] = ['sans', 'serif', 'mono'];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function sanitizeFrameSettings(partial?: Partial<FrameSettings> | null): FrameSettings {
  if (!partial || typeof partial !== 'object') {
    return { ...DEFAULT_FRAME_SETTINGS };
  }

  return {
    aspectRatio: VALID_ASPECT_RATIOS.includes(partial.aspectRatio as AspectRatio)
      ? (partial.aspectRatio as AspectRatio)
      : DEFAULT_FRAME_SETTINGS.aspectRatio,
    layout: VALID_LAYOUTS.includes(partial.layout as LayoutStyle)
      ? (partial.layout as LayoutStyle)
      : DEFAULT_FRAME_SETTINGS.layout,
    theme: VALID_THEMES.includes(partial.theme as ColorTheme)
      ? (partial.theme as ColorTheme)
      : DEFAULT_FRAME_SETTINGS.theme,
    overlayPosition: VALID_OVERLAY_POSITIONS.includes(partial.overlayPosition as OverlayPosition)
      ? (partial.overlayPosition as OverlayPosition)
      : DEFAULT_FRAME_SETTINGS.overlayPosition,
    paddingPercent:
      typeof partial.paddingPercent === 'number' && Number.isFinite(partial.paddingPercent)
        ? clamp(Math.round(partial.paddingPercent), PADDING_MIN, PADDING_MAX)
        : DEFAULT_FRAME_SETTINGS.paddingPercent,
    dropShadow:
      typeof partial.dropShadow === 'boolean'
        ? partial.dropShadow
        : DEFAULT_FRAME_SETTINGS.dropShadow,
    fontFamily: VALID_FONTS.includes(partial.fontFamily as FontFamily)
      ? (partial.fontFamily as FontFamily)
      : DEFAULT_FRAME_SETTINGS.fontFamily,
    showCameraLens:
      typeof partial.showCameraLens === 'boolean'
        ? partial.showCameraLens
        : DEFAULT_FRAME_SETTINGS.showCameraLens,
    showSettings:
      typeof partial.showSettings === 'boolean'
        ? partial.showSettings
        : DEFAULT_FRAME_SETTINGS.showSettings,
    showFocalLength35mm:
      typeof partial.showFocalLength35mm === 'boolean'
        ? partial.showFocalLength35mm
        : DEFAULT_FRAME_SETTINGS.showFocalLength35mm,
    showDate:
      typeof partial.showDate === 'boolean' ? partial.showDate : DEFAULT_FRAME_SETTINGS.showDate,
    showTime:
      typeof partial.showTime === 'boolean' ? partial.showTime : DEFAULT_FRAME_SETTINGS.showTime,
    customSignature:
      typeof partial.customSignature === 'string'
        ? partial.customSignature.slice(0, 60)
        : DEFAULT_FRAME_SETTINGS.customSignature,
    frameShowExif:
      typeof partial.frameShowExif === 'boolean'
        ? partial.frameShowExif
        : DEFAULT_FRAME_SETTINGS.frameShowExif,
    mixedAspectRatio: VALID_MIXED_ASPECT_RATIOS.includes(
      partial.mixedAspectRatio as MixedAspectRatio,
    )
      ? (partial.mixedAspectRatio as MixedAspectRatio)
      : DEFAULT_FRAME_SETTINGS.mixedAspectRatio,
    mixedBackground: VALID_MIXED_BACKGROUNDS.includes(partial.mixedBackground as MixedBackground)
      ? (partial.mixedBackground as MixedBackground)
      : DEFAULT_FRAME_SETTINGS.mixedBackground,
    mixedShowExif:
      typeof partial.mixedShowExif === 'boolean'
        ? partial.mixedShowExif
        : DEFAULT_FRAME_SETTINGS.mixedShowExif,
  };
}

export function sanitizeExportSettings(partial?: Partial<ExportSettings> | null): ExportSettings {
  if (!partial || typeof partial !== 'object') {
    return { ...DEFAULT_EXPORT_SETTINGS };
  }

  return {
    targetWidth: partial.targetWidth === 1440 ? 1440 : 1080,
    jpegQuality:
      typeof partial.jpegQuality === 'number' && Number.isFinite(partial.jpegQuality)
        ? Number(clamp(partial.jpegQuality, JPEG_QUALITY_MIN, JPEG_QUALITY_MAX).toFixed(2))
        : DEFAULT_EXPORT_SETTINGS.jpegQuality,
    outputSharpen:
      typeof partial.outputSharpen === 'boolean'
        ? partial.outputSharpen
        : DEFAULT_EXPORT_SETTINGS.outputSharpen,
  };
}

export function loadSavedSettings(): SavedStudioSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        frameSettings: { ...DEFAULT_FRAME_SETTINGS },
        exportSettings: { ...DEFAULT_EXPORT_SETTINGS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedStudioSettings>;
    return {
      frameSettings: sanitizeFrameSettings(parsed.frameSettings),
      exportSettings: sanitizeExportSettings(parsed.exportSettings),
    };
  } catch {
    return {
      frameSettings: { ...DEFAULT_FRAME_SETTINGS },
      exportSettings: { ...DEFAULT_EXPORT_SETTINGS },
    };
  }
}

export function saveSettings(settings: SavedStudioSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // プライベートブラウジング等で書き込み不可の場合は無視する
  }
}
