import { Frame, Layers, Moon, Sun } from 'lucide-react';
import {
  ASPECT_RATIO_OPTIONS,
  MIXED_ASPECT_RATIO_OPTIONS,
  MIXED_BACKGROUND_HEX,
  OVERLAY_POSITION_UI_OPTIONS,
  PADDING_MAX,
  PADDING_MIN,
} from '../../constants/defaults';
import type { FontFamily, FrameSettings, LayoutStyle, PhotoItem } from '../../types';
import { calculateCanvasDimensions } from '../../utils/canvasRenderer';

interface FrameTabProps {
  photo: PhotoItem;
  settings: FrameSettings;
  photoCount: number;
  batchAutoAspectRatio: number;
  onSwitchLayoutMode: (mode: 'frame' | 'mixed') => void;
  onChange: (patch: Partial<FrameSettings>) => void;
}

const FRAME_LAYOUT_OPTIONS: {
  value: Exclude<LayoutStyle, 'mixed'>;
  label: string;
  desc: string;
}[] = [
  { value: 'classic', label: 'Classic', desc: '下部広め枠' },
  { value: 'minimal', label: 'Minimal', desc: '均等枠' },
  { value: 'overlay', label: 'Overlay', desc: '端オーバーレイ' },
];

const FONT_OPTIONS: { value: FontFamily; label: string }[] = [
  { value: 'sans', label: 'サンセリフ' },
  { value: 'serif', label: 'セリフ' },
  { value: 'mono', label: '等幅 Mono' },
];

export function FrameTab({
  photo,
  settings,
  photoCount,
  batchAutoAspectRatio,
  onSwitchLayoutMode,
  onChange,
}: FrameTabProps) {
  const isMixed = settings.layout === 'mixed';
  const isOverlay = settings.layout === 'overlay';

  const mixedCanvasDims = isMixed
    ? calculateCanvasDimensions(photo.width, photo.height, settings, 1080, batchAutoAspectRatio)
    : null;
  const isPhotoTallerThanMixedCanvas =
    mixedCanvasDims !== null &&
    photo.width / Math.max(1, photo.height) < mixedCanvasDims.width / mixedCanvasDims.height;

  const isExifPrintEnabled = isMixed ? settings.mixedShowExif : settings.frameShowExif;

  return (
    <div className="space-y-5 pb-4">
      {/* レイアウトモード（額縁モード / 擬似Mixedモード） */}
      <section className="space-y-2">
        <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          レイアウトモード
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSwitchLayoutMode('frame')}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
              !isMixed
                ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <Frame className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold">額縁モード</div>
              <div className="truncate text-[10px] text-zinc-400">均等余白＋Exif</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSwitchLayoutMode('mixed')}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
              isMixed
                ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold">擬似Mixedモード</div>
              <div className="truncate text-[10px] text-zinc-400">枠なし混在風</div>
            </div>
          </button>
        </div>
      </section>

      {isMixed ? (
        <>
          <p className="rounded-lg bg-zinc-800/70 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300">
            左右余白0pxの横幅フルフィットで配置し、上下のみ背景色で塗りつぶします。全画像が同じサイズに統一されます。
          </p>

          {/* 背景色プリセット（Instagram UI同化） */}
          <section className="space-y-2">
            <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              背景色プリセット（Instagram UI同化）
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ mixedBackground: 'black' })}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition ${
                  settings.mixedBackground === 'black'
                    ? 'border-zinc-200 bg-black text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-zinc-600"
                  style={{ backgroundColor: MIXED_BACKGROUND_HEX.black }}
                />
                <span>Pure Black</span>
              </button>
              <button
                type="button"
                onClick={() => onChange({ mixedBackground: 'white' })}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition ${
                  settings.mixedBackground === 'white'
                    ? 'border-zinc-200 bg-white text-zinc-950'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-zinc-400"
                  style={{ backgroundColor: MIXED_BACKGROUND_HEX.white }}
                />
                <span>Pure White</span>
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-zinc-500">
              {settings.mixedBackground === 'black'
                ? '※ Pure Black (#000000)：ダークモードのInstagramフィードに余白が溶け込みます（推奨）。'
                : '※ Pure White (#FFFFFF)：ライトモードのInstagramフィードに余白が溶け込みます。'}
            </p>
          </section>

          {/* 擬似Mixed 出力キャンバス比率 */}
          <section className="space-y-2">
            <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              出力キャンバス比率
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {MIXED_ASPECT_RATIO_OPTIONS.map((opt) => {
                const active = settings.mixedAspectRatio === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ mixedAspectRatio: opt.value })}
                    className={`rounded-xl border px-2 py-2 text-left transition ${
                      active
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="truncate text-[10px] opacity-75">{opt.subLabel}</div>
                  </button>
                );
              })}
            </div>
            {settings.mixedAspectRatio === 'auto' && (
              <p className="text-[10px] leading-relaxed text-zinc-500">
                ※ バッチ内で最も縦長の写真に合わせて自動統一（上限 4:5 / 1080×1350px基準）し、不要な上下余白を最小化します。
              </p>
            )}
            {isPhotoTallerThanMixedCanvas && (
              <p className="text-[10px] leading-relaxed text-amber-300/90">
                ※ 選択中の写真はキャンバスより縦長のため、クロップを防ぎ高さ基準で収めています。
              </p>
            )}
          </section>
        </>
      ) : (
        <>
          {/* 額縁レイアウト */}
          <section className="space-y-2">
            <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              レイアウト
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FRAME_LAYOUT_OPTIONS.map((opt) => {
                const active = settings.layout === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ layout: opt.value })}
                    className={`rounded-xl border px-2 py-2 text-left transition ${
                      active
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] text-zinc-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
            {isOverlay && (
              <p className="rounded-lg bg-zinc-800/70 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300">
                Overlay は元画像のアスペクト比のまま枠なしで端へ印字します（単写真や他SNS・保存用途向け）。
              </p>
            )}
          </section>

          {/* カラーテーマ（Overlay時は非表示） */}
          {!isOverlay && (
            <section className="space-y-2">
              <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                配色テーマ
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ theme: 'light' })}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition ${
                    settings.theme === 'light'
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light（白枠）</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ theme: 'dark' })}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition ${
                    settings.theme === 'dark'
                      ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark（黒枠）</span>
                </button>
              </div>
            </section>
          )}

          {/* Overlay 配置位置 */}
          {isOverlay && (
            <section className="space-y-2">
              <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                オーバーレイ配置位置
              </label>
              <div className="grid grid-cols-2 gap-2">
                {OVERLAY_POSITION_UI_OPTIONS.map((opt) => {
                  const active = settings.overlayPosition === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ overlayPosition: opt.value })}
                      className={`rounded-xl border py-2 text-xs font-medium transition ${
                        active
                          ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 出力アスペクト比 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                出力アスペクト比
              </label>
              {isOverlay && (
                <span className="text-[10px] text-zinc-400">Overlay時は自動でOriginal</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ASPECT_RATIO_OPTIONS.map((opt) => {
                const active = !isOverlay && settings.aspectRatio === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isOverlay}
                    onClick={() => onChange({ aspectRatio: opt.value })}
                    className={`rounded-xl border px-2 py-2 text-left transition ${
                      isOverlay
                        ? 'cursor-not-allowed border-zinc-800/60 bg-zinc-950/30 text-zinc-600'
                        : active
                          ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="truncate text-[10px] opacity-75">{opt.subLabel}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 余白＆ドロップシャドウ（枠あり時のみ） */}
          {!isOverlay && (
            <section className="space-y-3 rounded-xl border border-zinc-800/90 bg-zinc-950/40 p-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">余白サイズ</span>
                  <span className="font-mono text-zinc-400">{settings.paddingPercent}%</span>
                </div>
                <input
                  type="range"
                  min={PADDING_MIN}
                  max={PADDING_MAX}
                  step={1}
                  value={settings.paddingPercent}
                  onChange={(e) => onChange({ paddingPercent: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
                {settings.aspectRatio === '4:5' && (
                  <p className="text-[10px] leading-relaxed text-zinc-500">
                    ※ 4:5 は 3:4 グリッド表示時に左右が約3.1%切れます（余白5%以上で写真・文字は枠内に収まります）。
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-center justify-between pt-1">
                <span className="text-xs font-medium text-zinc-300">
                  {settings.theme === 'dark' ? '境界ハイライト / 光彩' : 'ドロップシャドウ'}
                </span>
                <input
                  type="checkbox"
                  checked={settings.dropShadow}
                  onChange={(e) => onChange({ dropShadow: e.target.checked })}
                  className="h-4 w-4 accent-zinc-100"
                />
              </label>
            </section>
          )}
        </>
      )}

      {/* Exifテキスト印字マスタースイッチ（額縁・擬似Mixed共通） */}
      <section className="space-y-2 rounded-xl border border-zinc-800/90 bg-zinc-950/40 p-3">
        <ToggleRow
          label="Exifテキストを印字する"
          checked={isExifPrintEnabled}
          onChange={(v) =>
            onChange(isMixed ? { mixedShowExif: v } : { frameShowExif: v })
          }
        />
      </section>

      {/* フォント・表示項目 */}
      {isExifPrintEnabled && (
        <>
          <section className="space-y-2">
            <label className="block text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              フォント
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FONT_OPTIONS.map((opt) => {
                const active = settings.fontFamily === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ fontFamily: opt.value })}
                    className={`rounded-xl border py-2 text-xs font-medium transition ${
                      active
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2 rounded-xl border border-zinc-800/90 bg-zinc-950/40 p-3">
            <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
              印字項目の表示
            </div>

            <ToggleRow
              label="カメラ・レンズ名"
              checked={settings.showCameraLens}
              onChange={(v) => onChange({ showCameraLens: v })}
            />
            <ToggleRow
              label="撮影設定（焦点距離 / F値 / SS / ISO）"
              checked={settings.showSettings}
              onChange={(v) => onChange({ showSettings: v })}
            />
            <ToggleRow
              label="35mm換算焦点距離を併記"
              checked={settings.showFocalLength35mm}
              disabled={!settings.showSettings}
              onChange={(v) => onChange({ showFocalLength35mm: v })}
            />
            <ToggleRow
              label="撮影日（YYYY.MM.DD）"
              checked={settings.showDate}
              onChange={(v) => onChange({ showDate: v })}
            />
            <ToggleRow
              label="撮影時刻も表示（HH:mm）"
              checked={settings.showTime}
              disabled={!settings.showDate}
              onChange={(v) => onChange({ showTime: v })}
            />

            <div className="pt-2">
              <label className="mb-1 block text-[11px] text-zinc-400">カスタム署名（任意）</label>
              <input
                type="text"
                value={settings.customSignature}
                maxLength={60}
                placeholder="例: Photo by @yourhandle"
                onChange={(e) => onChange({ customSignature: e.target.value })}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
              />
            </div>
          </section>
        </>
      )}

      {/* 全画像一括適用の案内 */}
      {photoCount > 1 && (
        <p className="rounded-xl border border-zinc-800/80 bg-zinc-950/40 px-3 py-2 text-[11px] leading-relaxed text-zinc-400">
          ※ 「比率・枠」タブの設定は読み込んだ全{photoCount}枚に自動で一括適用されます。
        </p>
      )}
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, checked, disabled = false, onChange }: ToggleRowProps) {
  return (
    <label
      className={`flex items-center justify-between py-0.5 ${
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
      }`}
    >
      <span className="text-xs text-zinc-300">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-zinc-100"
      />
    </label>
  );
}
