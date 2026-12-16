import { Loader2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { DropZone } from './components/DropZone';
import { Header } from './components/Header';
import { PreviewCanvas } from './components/PreviewCanvas';
import { ThumbnailStrip } from './components/ThumbnailStrip';
import { usePhotoStudio } from './hooks/usePhotoStudio';
import { calculateBatchAutoAspectRatio } from './utils/canvasRenderer';

export function App() {
  const {
    photos,
    selectedPhoto,
    selectedId,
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
  } = usePhotoStudio();

  const [isWindowDragging, setIsWindowDragging] = useState(false);

  const batchAutoAspectRatio = useMemo(
    () => calculateBatchAutoAspectRatio(photos),
    [photos],
  );

  return (
    <div
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100"
      onDragOver={(e) => {
        if (photos.length > 0) {
          e.preventDefault();
          setIsWindowDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsWindowDragging(false);
        }
      }}
      onDrop={(e) => {
        if (photos.length > 0) {
          e.preventDefault();
          setIsWindowDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            addFiles(e.dataTransfer.files);
          }
        }
      }}
    >
      <Header
        photoCount={photos.length}
        onAddFiles={addFiles}
        onClearAll={clearAllPhotos}
      />

      {/* エラー通知バナー */}
      {errorMessage && (
        <div className="flex shrink-0 items-center justify-between border-b border-red-900/70 bg-red-950/70 px-3 py-2 text-xs text-red-200">
          <span className="truncate">{errorMessage}</span>
          <button
            type="button"
            onClick={dismissError}
            className="ml-2 rounded p-0.5 hover:bg-red-900/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* メイン領域 */}
      {selectedPhoto ? (
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* 左/上部：プレビュー + サムネイルストリップ */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            <PreviewCanvas
              photo={selectedPhoto}
              exportSettings={exportSettings}
              batchAutoAspectRatio={batchAutoAspectRatio}
            />
            <ThumbnailStrip
              photos={photos}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onMove={movePhoto}
              onRemove={removePhoto}
              onAddFiles={addFiles}
            />
          </div>

          {/* 右/下部：コントロールパネル */}
          <ControlPanel
            photo={selectedPhoto}
            photos={photos}
            exportSettings={exportSettings}
            batchAutoAspectRatio={batchAutoAspectRatio}
            onSwitchLayoutMode={switchLayoutMode}
            onUpdateFrameSettings={updateSelectedFrameSettings}
            onUpdateExif={updateSelectedExif}
            onApplyTimezoneToAll={applyTimezoneOffsetToAll}
            onUpdateExportSettings={updateExportSettings}
          />
        </main>
      ) : (
        <DropZone onFilesSelected={addFiles} />
      )}

      {/* ドラッグ追加オーバーレイ */}
      {isWindowDragging && photos.length > 0 && (
        <div
          onDragLeave={() => setIsWindowDragging(false)}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/80 backdrop-blur-xs"
        >
          <div className="rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-900/90 px-8 py-6 text-sm font-semibold text-zinc-100">
            ドロップして画像・ZIPを追加
          </div>
        </div>
      )}

      {/* 読み込み進捗オーバーレイ */}
      {loadProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs">
          <div className="w-72 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-center shadow-2xl">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-zinc-100" />
            <div className="mt-3 text-xs font-semibold text-zinc-100">
              画像を読み込み中（{loadProgress.current} / {loadProgress.total}）
            </div>
            <div className="mt-1 truncate text-[11px] text-zinc-400">
              {loadProgress.fileName}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
