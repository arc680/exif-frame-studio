export type AspectRatio = '3:4' | '4:5' | '1:1' | '1.91:1' | '9:16' | 'original';

export type MixedAspectRatio = 'auto' | '4:5' | '3:4' | '1:1' | '1.91:1' | '9:16';

export type EffectiveAspectRatio = AspectRatio | 'auto';

export type LayoutStyle = 'classic' | 'minimal' | 'overlay' | 'mixed';

export type ColorTheme = 'light' | 'dark';

export type MixedBackground = 'black' | 'white';

export type OverlayPosition = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

export type FontFamily = 'sans' | 'serif' | 'mono';

export type TargetWidth = 1080 | 1440;

export interface ExifData {
  makeModel: string;
  lensModel: string;
  focalLength: string;
  focalLength35mm: string;
  fNumber: string;
  exposureTime: string;
  iso: string;
  /** 元Exifから取得したローカル時刻表現 (YYYY-MM-DDTHH:mm:ss) */
  rawDateTime: string | null;
  /** 手動で日時の文字列を上書きする場合の値 (空文字・nullの場合はrawDateTime+時差から計算) */
  manualDateText: string | null;
  /** 非破壊タイムゾーン補正オフセット（分単位、例: +9h = 540, -7h = -420） */
  timezoneOffsetMinutes: number;
}

export interface FrameSettings {
  aspectRatio: AspectRatio;
  layout: LayoutStyle;
  theme: ColorTheme;
  overlayPosition: OverlayPosition;
  paddingPercent: number;
  dropShadow: boolean;
  fontFamily: FontFamily;
  showCameraLens: boolean;
  showSettings: boolean;
  showFocalLength35mm: boolean;
  showDate: boolean;
  showTime: boolean;
  customSignature: string;
  frameShowExif: boolean;
  mixedAspectRatio: MixedAspectRatio;
  mixedBackground: MixedBackground;
  mixedShowExif: boolean;
}

export interface ExportSettings {
  targetWidth: TargetWidth;
  jpegQuality: number;
  outputSharpen: boolean;
}

export interface PhotoItem {
  id: string;
  originalName: string;
  /** 書き出し時に使用する描画可能な元Blob（HEICの場合は変換後Blob） */
  sourceBlob: Blob;
  /** UIプレビュー用の軽量リサイズBlob URL（長辺1800px以下） */
  previewUrl: string;
  /** 正立状態での元画像幅(px) */
  width: number;
  /** 正立状態での元画像高さ(px) */
  height: number;
  exif: ExifData;
  frameSettings: FrameSettings;
}

export interface SavedStudioSettings {
  frameSettings: FrameSettings;
  exportSettings: ExportSettings;
}
