import JSZip from 'jszip';
import { JPEG_QUALITY_MAX, JPEG_QUALITY_MIN } from '../constants/defaults';
import type { ExportSettings, PhotoItem } from '../types';
import { calculateBatchAutoAspectRatio, renderFramedCanvas } from './canvasRenderer';
import { decodeImageBitmap } from './fileLoader';

export function stripExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0) return fileName;
  return fileName.slice(0, lastDot);
}

export function buildExportFilename(
  originalName: string,
  sequenceIndex?: number,
  totalCount = 1,
): string {
  const base = stripExtension(originalName);
  if (typeof sequenceIndex !== 'number') {
    return `${base}_ig.jpg`;
  }
  const padDigits = Math.max(2, String(totalCount).length);
  const seq = String(sequenceIndex + 1).padStart(padDigits, '0');
  return `${seq}_${base}_ig.jpg`;
}

export async function renderPhotoToJpegBlob(
  photo: PhotoItem,
  exportSettings: ExportSettings,
  batchAutoAspectRatio?: number,
): Promise<Blob> {
  const bitmap = await decodeImageBitmap(photo.sourceBlob);
  const offscreenCanvas = document.createElement('canvas');

  try {
    await renderFramedCanvas(offscreenCanvas, bitmap, photo.exif, photo.frameSettings, {
      targetWidth: exportSettings.targetWidth,
      outputSharpen: exportSettings.outputSharpen,
      batchAutoAspectRatio,
    });

    const quality = Math.min(
      JPEG_QUALITY_MAX,
      Math.max(JPEG_QUALITY_MIN, exportSettings.jpegQuality),
    );

    const jpegBlob = await new Promise<Blob>((resolve, reject) => {
      offscreenCanvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('JPEG書き出しに失敗しました'));
        },
        'image/jpeg',
        quality,
      );
    });

    return jpegBlob;
  } finally {
    bitmap.close();
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 15_000);
}

export async function exportSinglePhoto(
  photo: PhotoItem,
  exportSettings: ExportSettings,
  batchPhotos?: ReadonlyArray<PhotoItem>,
): Promise<void> {
  const batchAutoAspectRatio = calculateBatchAutoAspectRatio(
    batchPhotos && batchPhotos.length > 0 ? batchPhotos : [photo],
  );
  const blob = await renderPhotoToJpegBlob(photo, exportSettings, batchAutoAspectRatio);
  const filename = buildExportFilename(photo.originalName);
  triggerBlobDownload(blob, filename);
}

/**
 * モバイルブラウザのメモリクラッシュを防ぐため、1枚ずつ直列に書き出し・ZIP格納する。
 */
export async function exportAllAsZip(
  photos: PhotoItem[],
  exportSettings: ExportSettings,
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  const zip = new JSZip();
  const total = photos.length;
  const usedNames = new Set<string>();
  const batchAutoAspectRatio = calculateBatchAutoAspectRatio(photos);

  for (let i = 0; i < total; i++) {
    const photo = photos[i];
    const blob = await renderPhotoToJpegBlob(photo, exportSettings, batchAutoAspectRatio);

    let filename = buildExportFilename(photo.originalName, i, total);
    if (usedNames.has(filename)) {
      filename = `${String(i + 1).padStart(2, '0')}_${i}_${stripExtension(photo.originalName)}_ig.jpg`;
    }
    usedNames.add(filename);

    zip.file(filename, blob);
    onProgress?.(i + 1, total);

    // UIスレッドとGCに余裕を与える
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
  });
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;

  triggerBlobDownload(zipBlob, `exif-frames_${stamp}.zip`);
}
