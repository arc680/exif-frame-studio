import JSZip from 'jszip';
import { PREVIEW_MAX_EDGE } from '../constants/defaults';
import type { FrameSettings, PhotoItem } from '../types';
import { getSrgb2DContext } from './canvasRenderer';
import { extractExifData } from './exif';

const STANDARD_IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;
const HEIC_EXT_RE = /\.(heic|heif)$/i;
const ZIP_EXT_RE = /\.zip$/i;

export interface ExtractedInputFile {
  name: string;
  blob: Blob;
}

function getBaseFileName(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

export function isSupportedImageFile(name: string, mimeType = ''): boolean {
  return (
    STANDARD_IMAGE_EXT_RE.test(name) ||
    HEIC_EXT_RE.test(name) ||
    /^image\/(jpeg|png|webp|heic|heif)$/i.test(mimeType)
  );
}

export function isHeicFile(name: string, mimeType = ''): boolean {
  return HEIC_EXT_RE.test(name) || /^image\/(heic|heif)$/i.test(mimeType);
}

function isHiddenOrSystemEntry(zipPath: string): boolean {
  if (zipPath.startsWith('__MACOSX/') || zipPath.includes('/__MACOSX/')) {
    return true;
  }
  const base = getBaseFileName(zipPath);
  return base.startsWith('.') || base.length === 0;
}

function getMimeTypeFromExtension(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

/**
 * ドラッグ＆ドロップまたはファイル選択で渡されたファイル群（ZIP含む）を展開し、
 * 処理対象の画像ファイル一覧を返す。
 */
export async function expandInputFiles(
  files: FileList | File[],
): Promise<ExtractedInputFile[]> {
  const fileArray = Array.from(files);
  const results: ExtractedInputFile[] = [];

  for (const file of fileArray) {
    const isZip =
      ZIP_EXT_RE.test(file.name) ||
      file.type === 'application/zip' ||
      file.type === 'application/x-zip-compressed';

    if (isZip) {
      const zip = await JSZip.loadAsync(file);
      const entryNames = Object.keys(zip.files).sort((a, b) => a.localeCompare(b));

      for (const entryName of entryNames) {
        const entry = zip.files[entryName];
        if (!entry || entry.dir || isHiddenOrSystemEntry(entryName)) {
          continue;
        }
        const baseName = getBaseFileName(entryName);
        if (!isSupportedImageFile(baseName)) {
          continue;
        }
        const arrayBuffer = await entry.async('arraybuffer');
        const mime = getMimeTypeFromExtension(baseName);
        results.push({
          name: baseName,
          blob: new Blob([arrayBuffer], { type: mime }),
        });
      }
      continue;
    }

    if (isSupportedImageFile(file.name, file.type)) {
      results.push({
        name: file.name,
        blob: file,
      });
    }
  }

  return results;
}

/**
 * Exif Orientation に従った正立 ImageBitmap を生成する。
 */
export async function decodeImageBitmap(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    return await createImageBitmap(blob);
  }
}

/**
 * ブラウザが直接デコードできない HEIC/HEIF ファイルのみ、
 * 動的インポートした heic2any で中間JPEGを挟まずロスレス PNG Blob へデコードする（2回圧縮防止）。
 */
export async function ensureDecodableImageBlob(
  blob: Blob,
  fileName: string,
): Promise<Blob> {
  if (!isHeicFile(fileName, blob.type)) {
    return blob;
  }

  // Safari 等でネイティブに HEIC をデコードできる場合は変換をスキップする
  try {
    const nativeTest = await decodeImageBitmap(blob);
    nativeTest.close();
    return blob;
  } catch {
    // 非対応ブラウザ向けフォールバック：HEIC入力時のみ動的インポート
  }

  const heic2anyModule = await import('heic2any');
  const heic2any = heic2anyModule.default;
  const converted = await heic2any({
    blob,
    toType: 'image/png',
  });

  return Array.isArray(converted) ? converted[0] : converted;
}

/**
 * UIプレビュー用の軽量リサイズ画像URL（長辺 PREVIEW_MAX_EDGE 以下）を生成する。
 */
async function createLightweightPreviewUrl(
  bitmap: ImageBitmap,
): Promise<string> {
  const maxDim = Math.max(bitmap.width, bitmap.height);
  const scale = maxDim > PREVIEW_MAX_EDGE ? PREVIEW_MAX_EDGE / maxDim : 1;
  const targetW = Math.max(1, Math.round(bitmap.width * scale));
  const targetH = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  try {
    const ctx = getSrgb2DContext(canvas);
    if (!ctx) {
      throw new Error('プレビュー用Canvasの初期化に失敗しました');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const previewBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('プレビュー画像の生成に失敗しました'));
        },
        'image/jpeg',
        0.88,
      );
    });

    return URL.createObjectURL(previewBlob);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 1画像分のExif抽出・HEICデコード・軽量プレビュー生成を順次行い、PhotoItemを構築する。
 */
export async function loadPhotoItem(
  fileName: string,
  rawBlob: Blob,
  initialFrameSettings: FrameSettings,
): Promise<PhotoItem> {
  // HEIC変換でExifが失われないよう、必ず元Blobから先にExifを抽出する
  const exif = await extractExifData(rawBlob);
  const sourceBlob = await ensureDecodableImageBlob(rawBlob, fileName);

  const bitmap = await decodeImageBitmap(sourceBlob);
  try {
    const previewUrl = await createLightweightPreviewUrl(bitmap);
    return {
      id: generateId(),
      originalName: fileName,
      sourceBlob,
      previewUrl,
      width: bitmap.width,
      height: bitmap.height,
      exif,
      frameSettings: { ...initialFrameSettings },
    };
  } finally {
    bitmap.close();
  }
}
