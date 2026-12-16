import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExifData, ExportSettings, FrameSettings, LayoutStyle, PhotoItem } from '../types';
import { expandInputFiles, loadPhotoItem } from '../utils/fileLoader';
import { loadSavedSettings, saveSettings } from '../utils/storage';

export interface LoadProgress {
  current: number;
  total: number;
  fileName: string;
}

export function usePhotoStudio() {
  const initialSaved = useMemo(() => loadSavedSettings(), []);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [defaultFrameSettings, setDefaultFrameSettings] = useState<FrameSettings>(
    initialSaved.frameSettings,
  );
  const [exportSettings, setExportSettings] = useState<ExportSettings>(
    initialSaved.exportSettings,
  );
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const photosRef = useRef<PhotoItem[]>([]);
  photosRef.current = photos;

  const lastFrameLayoutRef = useRef<Exclude<LayoutStyle, 'mixed'>>(
    initialSaved.frameSettings.layout === 'mixed'
      ? 'classic'
      : initialSaved.frameSettings.layout,
  );

  // アンマウント時に残存する Object URL をすべて解放
  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  // 設定変更時に LocalStorage へ永続化
  useEffect(() => {
    saveSettings({
      frameSettings: defaultFrameSettings,
      exportSettings,
    });
  }, [defaultFrameSettings, exportSettings]);

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedId) ?? photos[0] ?? null,
    [photos, selectedId],
  );

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setErrorMessage(null);
      try {
        const extracted = await expandInputFiles(files);
        if (extracted.length === 0) {
          setErrorMessage(
            '対応する画像ファイル（JPEG / PNG / WebP / HEIC / ZIP）が見つかりませんでした。',
          );
          return;
        }

        const loaded: PhotoItem[] = [];
        const failedNames: string[] = [];

        for (let i = 0; i < extracted.length; i++) {
          const { name, blob } = extracted[i];
          setLoadProgress({
            current: i + 1,
            total: extracted.length,
            fileName: name,
          });
          try {
            const item = await loadPhotoItem(name, blob, defaultFrameSettings);
            loaded.push(item);
          } catch (err) {
            console.error(`Failed to load ${name}:`, err);
            failedNames.push(name);
          }
          await new Promise((resolve) => setTimeout(resolve, 0));
        }

        if (loaded.length > 0) {
          setPhotos((prev) => [...prev, ...loaded]);
          setSelectedId((prevSelected) => prevSelected ?? loaded[0].id);
        }

        if (failedNames.length > 0) {
          setErrorMessage(
            `一部の画像を読み込めませんでした: ${failedNames.slice(0, 3).join(', ')}${
              failedNames.length > 3 ? ` ほか${failedNames.length - 3}件` : ''
            }`,
          );
        }
      } catch (err) {
        console.error(err);
        setErrorMessage('ファイルの展開または読み込み中にエラーが発生しました。');
      } finally {
        setLoadProgress(null);
      }
    },
    [defaultFrameSettings],
  );

  const removePhoto = useCallback((id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((p) => p.id !== id);
      setSelectedId((currentSelected) => {
        if (currentSelected !== id) return currentSelected;
        const removedIndex = prev.findIndex((p) => p.id === id);
        const fallback = next[removedIndex] ?? next[removedIndex - 1] ?? next[0] ?? null;
        return fallback ? fallback.id : null;
      });
      return next;
    });
  }, []);

  const clearAllPhotos = useCallback(() => {
    setPhotos((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
    setSelectedId(null);
    setErrorMessage(null);
  }, []);

  const movePhoto = useCallback((id: string, direction: 'left' | 'right') => {
    setPhotos((prev) => {
      const index = prev.findIndex((p) => p.id === id);
      if (index === -1) return prev;
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  }, []);

  const updateSelectedFrameSettings = useCallback(
    (patch: Partial<FrameSettings>) => {
      if (patch.layout && patch.layout !== 'mixed') {
        lastFrameLayoutRef.current = patch.layout;
      }

      const normalizePatch = (base: FrameSettings): FrameSettings => {
        const merged: FrameSettings = { ...base, ...patch };
        if (patch.mixedShowExif === true || patch.frameShowExif === true) {
          const hasAnyItem =
            merged.showCameraLens ||
            merged.showSettings ||
            merged.showDate ||
            merged.customSignature.trim().length > 0;
          if (!hasAnyItem) {
            merged.showCameraLens = true;
            merged.showSettings = true;
            merged.showDate = true;
          }
        }
        return merged;
      };

      const baseSettings = selectedPhoto?.frameSettings ?? defaultFrameSettings;
      const nextSettings = normalizePatch(baseSettings);
      setDefaultFrameSettings(nextSettings);

      // 「比率・枠」タブの設定は全画像に一括適用（Exifデータ・時差オフセットは保持）
      setPhotos((prev) =>
        prev.map((item) => ({
          ...item,
          frameSettings: { ...nextSettings },
        })),
      );
    },
    [selectedPhoto, defaultFrameSettings],
  );

  const switchLayoutMode = useCallback(
    (mode: 'frame' | 'mixed') => {
      const currentSettings = selectedPhoto?.frameSettings ?? defaultFrameSettings;

      if (mode === 'mixed') {
        if (currentSettings.layout !== 'mixed') {
          lastFrameLayoutRef.current = currentSettings.layout;
        }
        const mixedAspectRatio = currentSettings.mixedAspectRatio ?? 'auto';
        const mixedBackground = currentSettings.mixedBackground ?? 'black';
        const mixedShowExif = currentSettings.mixedShowExif ?? false;

        setDefaultFrameSettings((prev) => ({
          ...prev,
          layout: 'mixed',
          mixedAspectRatio,
          mixedBackground,
          mixedShowExif,
        }));
        setPhotos((prev) =>
          prev.map((item) => ({
            ...item,
            frameSettings: {
              ...item.frameSettings,
              layout: 'mixed',
              mixedAspectRatio,
              mixedBackground,
              mixedShowExif,
            },
          })),
        );
        return;
      }

      const restoreLayout = lastFrameLayoutRef.current;
      setDefaultFrameSettings((prev) => ({
        ...prev,
        layout: restoreLayout,
      }));
      setPhotos((prev) =>
        prev.map((item) => ({
          ...item,
          frameSettings: {
            ...item.frameSettings,
            layout: restoreLayout,
          },
        })),
      );
    },
    [selectedPhoto, defaultFrameSettings],
  );

  const updateSelectedExif = useCallback(
    (patch: Partial<ExifData>) => {
      if (!selectedPhoto) return;
      setPhotos((prev) =>
        prev.map((item) =>
          item.id === selectedPhoto.id
            ? { ...item, exif: { ...item.exif, ...patch } }
            : item,
        ),
      );
    },
    [selectedPhoto],
  );

  const applyTimezoneOffsetToAll = useCallback((offsetMinutes: number) => {
    setPhotos((prev) =>
      prev.map((item) => ({
        ...item,
        exif: {
          ...item.exif,
          timezoneOffsetMinutes: offsetMinutes,
        },
      })),
    );
  }, []);

  const updateExportSettings = useCallback((patch: Partial<ExportSettings>) => {
    setExportSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const dismissError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return {
    photos,
    selectedPhoto,
    selectedId: selectedPhoto?.id ?? null,
    setSelectedId,
    exportSettings,
    loadProgress,
    errorMessage,
    dismissError,
    addFiles,
    removePhoto,
    clearAllPhotos,
    movePhoto,
    switchLayoutMode,
    updateSelectedFrameSettings,
    updateSelectedExif,
    applyTimezoneOffsetToAll,
    updateExportSettings,
  };
}
