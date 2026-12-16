import type {
  AspectRatio,
  ExportSettings,
  FontFamily,
  FrameSettings,
  MixedAspectRatio,
  MixedBackground,
  OverlayPosition,
} from '../types';

export const PADDING_MIN = 5;
export const PADDING_MAX = 10;
export const PREVIEW_MAX_EDGE = 1800;

export const JPEG_QUALITY_MIN = 0.85;
export const JPEG_QUALITY_MAX = 0.90;

/** 擬似Mixedモード自動最適化の縦長上限（4:5 = 1080 × 1350 px） */
export const MIXED_AUTO_MIN_RATIO = 4 / 5;

export const MIXED_BACKGROUND_HEX: Record<MixedBackground, string> = {
  black: '#000000',
  white: '#FFFFFF',
};

export const TIMEZONE_OFFSET_MIN_MINUTES = -26 * 60;
export const TIMEZONE_OFFSET_MAX_MINUTES = 26 * 60;
export const TIMEZONE_OFFSET_STEP_MINUTES = 30;

export const STORAGE_KEY = 'exif-frame-studio:settings:v1';

export const DEFAULT_FRAME_SETTINGS: FrameSettings = {
  aspectRatio: '4:5',
  layout: 'minimal',
  theme: 'light',
  overlayPosition: 'bottom-right',
  paddingPercent: 5,
  dropShadow: false,
  fontFamily: 'sans',
  showCameraLens: true,
  showSettings: true,
  showFocalLength35mm: false,
  showDate: true,
  showTime: false,
  customSignature: '',
  frameShowExif: true,
  mixedAspectRatio: 'auto',
  mixedBackground: 'black',
  mixedShowExif: false,
};

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  targetWidth: 1080,
  jpegQuality: 0.85,
  outputSharpen: false,
};

export interface AspectRatioOption {
  value: AspectRatio;
  label: string;
  subLabel: string;
  ratio: number | null;
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  { value: '4:5', label: '4:5', subLabel: '推奨・汎用縦長', ratio: 4 / 5 },
  { value: '3:4', label: '3:4', subLabel: '新グリッド一致', ratio: 3 / 4 },
  { value: '1:1', label: '1:1', subLabel: '正方形', ratio: 1 },
  { value: '1.91:1', label: '1.91:1', subLabel: '横長フィード', ratio: 1.91 },
  { value: '9:16', label: '9:16', subLabel: 'ストーリーズ', ratio: 9 / 16 },
  { value: 'original', label: 'Original', subLabel: '元画像比率', ratio: null },
];

export interface MixedAspectRatioOption {
  value: MixedAspectRatio;
  label: string;
  subLabel: string;
  ratio: number | null;
}

export const MIXED_ASPECT_RATIO_OPTIONS: MixedAspectRatioOption[] = [
  { value: 'auto', label: '自動最適化', subLabel: '推奨・余白最小', ratio: null },
  { value: '4:5', label: '4:5', subLabel: '上限・汎用縦長', ratio: 4 / 5 },
  { value: '3:4', label: '3:4', subLabel: '新グリッド一致', ratio: 3 / 4 },
  { value: '1:1', label: '1:1', subLabel: '正方形', ratio: 1 },
  { value: '1.91:1', label: '1.91:1', subLabel: '横長フィード', ratio: 1.91 },
  { value: '9:16', label: '9:16', subLabel: 'ストーリーズ', ratio: 9 / 16 },
];

export const FONT_STACKS: Record<FontFamily, string> = {
  sans: '"Inter", "Noto Sans JP", -apple-system, BlinkMacSystemFont, sans-serif',
  serif: '"Libre Baskerville", "Noto Serif JP", Georgia, serif',
  mono: '"JetBrains Mono", "Noto Sans JP", ui-monospace, SFMono-Regular, monospace',
};

export const OVERLAY_POSITION_UI_OPTIONS: { value: OverlayPosition; label: string }[] = [
  { value: 'bottom-left', label: '左下（左揃え）' },
  { value: 'bottom-right', label: '右下（右揃え）' },
];
