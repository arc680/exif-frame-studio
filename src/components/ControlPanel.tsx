import { Download, Sliders, Tag } from 'lucide-react';
import { useState } from 'react';
import type { ExifData, ExportSettings, FrameSettings, PhotoItem } from '../types';
import { ExifTab } from './tabs/ExifTab';
import { ExportTab } from './tabs/ExportTab';
import { FrameTab } from './tabs/FrameTab';

type TabKey = 'frame' | 'exif' | 'export';

interface ControlPanelProps {
  photo: PhotoItem;
  photos: PhotoItem[];
  exportSettings: ExportSettings;
  batchAutoAspectRatio: number;
  onSwitchLayoutMode: (mode: 'frame' | 'mixed') => void;
  onUpdateFrameSettings: (patch: Partial<FrameSettings>) => void;
  onUpdateExif: (patch: Partial<ExifData>) => void;
  onApplyTimezoneToAll: (offsetMinutes: number) => void;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
}

const TABS: { key: TabKey; label: string; icon: typeof Sliders }[] = [
  { key: 'frame', label: '比率・枠', icon: Sliders },
  { key: 'exif', label: 'Exif編集', icon: Tag },
  { key: 'export', label: '書き出し', icon: Download },
];

export function ControlPanel({
  photo,
  photos,
  exportSettings,
  batchAutoAspectRatio,
  onSwitchLayoutMode,
  onUpdateFrameSettings,
  onUpdateExif,
  onApplyTimezoneToAll,
  onUpdateExportSettings,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('frame');

  return (
    <aside className="flex h-[46dvh] w-full shrink-0 flex-col border-t border-zinc-800 bg-zinc-900/95 lg:h-full lg:w-[400px] lg:flex-none lg:border-t-0 lg:border-l">
      {/* タブナビゲーション */}
      <nav className="grid shrink-0 grid-cols-3 border-b border-zinc-800 bg-zinc-950/60 p-1">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                active
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* タブコンテンツ */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-4">
        {activeTab === 'frame' && (
          <FrameTab
            photo={photo}
            settings={photo.frameSettings}
            photoCount={photos.length}
            batchAutoAspectRatio={batchAutoAspectRatio}
            onSwitchLayoutMode={onSwitchLayoutMode}
            onChange={onUpdateFrameSettings}
          />
        )}
        {activeTab === 'exif' && (
          <ExifTab
            exif={photo.exif}
            frameSettings={photo.frameSettings}
            photoCount={photos.length}
            onChange={onUpdateExif}
            onApplyTimezoneToAll={onApplyTimezoneToAll}
          />
        )}
        {activeTab === 'export' && (
          <ExportTab
            photo={photo}
            photos={photos}
            exportSettings={exportSettings}
            batchAutoAspectRatio={batchAutoAspectRatio}
            onChange={onUpdateExportSettings}
          />
        )}
      </div>
    </aside>
  );
}
