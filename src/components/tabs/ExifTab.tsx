import { Check, Clock, Globe, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  TIMEZONE_OFFSET_MAX_MINUTES,
  TIMEZONE_OFFSET_MIN_MINUTES,
  TIMEZONE_OFFSET_STEP_MINUTES,
} from '../../constants/defaults';
import type { ExifData, FrameSettings } from '../../types';
import { formatOffsetHoursLabel, formatShiftedDateTime } from '../../utils/exif';

interface ExifTabProps {
  exif: ExifData;
  frameSettings: FrameSettings;
  photoCount: number;
  onChange: (patch: Partial<ExifData>) => void;
  onApplyTimezoneToAll: (offsetMinutes: number) => void;
}

// -26h 〜 +26h の30分刻みオプション（カメラ基準時刻と撮影地の相対時差を網羅）
const TIMEZONE_OFFSET_OPTIONS: number[] = Array.from(
  {
    length:
      Math.floor(
        (TIMEZONE_OFFSET_MAX_MINUTES - TIMEZONE_OFFSET_MIN_MINUTES) /
          TIMEZONE_OFFSET_STEP_MINUTES,
      ) + 1,
  },
  (_, i) => TIMEZONE_OFFSET_MIN_MINUTES + i * TIMEZONE_OFFSET_STEP_MINUTES,
);

export function ExifTab({
  exif,
  frameSettings,
  photoCount,
  onChange,
  onApplyTimezoneToAll,
}: ExifTabProps) {
  const [tzAppliedFlash, setTzAppliedFlash] = useState(false);

  const computedDatePreview = formatShiftedDateTime(
    exif.rawDateTime,
    exif.timezoneOffsetMinutes,
    frameSettings.showTime,
  );
  const rawDatePreview = formatShiftedDateTime(exif.rawDateTime, 0, true);

  const handleApplyTimezoneAll = () => {
    onApplyTimezoneToAll(exif.timezoneOffsetMinutes);
    setTzAppliedFlash(true);
    setTimeout(() => setTzAppliedFlash(false), 2200);
  };

  return (
    <div className="space-y-4 pb-4">
      {/* 機材・撮影パラメータ */}
      <section className="space-y-2.5">
        <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          撮影機材・設定（手動上書き可）
        </div>

        <FieldInput
          label="カメラ名"
          value={exif.makeModel}
          placeholder="例: Nikon Z 6_2"
          onChange={(v) => onChange({ makeModel: v })}
        />

        <FieldInput
          label="レンズ名"
          value={exif.lensModel}
          placeholder="例: NIKKOR Z 35mm f/1.8 S"
          onChange={(v) => onChange({ lensModel: v })}
        />

        <div className="grid grid-cols-2 gap-2">
          <FieldInput
            label="焦点距離"
            value={exif.focalLength}
            placeholder="例: 35mm"
            onChange={(v) => onChange({ focalLength: v })}
          />
          <FieldInput
            label="35mm換算"
            value={exif.focalLength35mm}
            placeholder="例: 52mm"
            onChange={(v) => onChange({ focalLength35mm: v })}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <FieldInput
            label="F値"
            value={exif.fNumber}
            placeholder="例: f/1.8"
            onChange={(v) => onChange({ fNumber: v })}
          />
          <FieldInput
            label="シャッター"
            value={exif.exposureTime}
            placeholder="例: 1/250s"
            onChange={(v) => onChange({ exposureTime: v })}
          />
          <FieldInput
            label="ISO感度"
            value={exif.iso}
            placeholder="例: ISO 100"
            onChange={(v) => onChange({ iso: v })}
          />
        </div>
      </section>

      {/* 非破壊タイムゾーン（時差）補正＆撮影日時 */}
      <section className="space-y-2.5 rounded-xl border border-zinc-800/90 bg-zinc-950/40 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
            <Globe className="h-3.5 w-3.5 text-zinc-400" />
            <span>撮影日時・タイムゾーン補正</span>
          </div>
          {exif.timezoneOffsetMinutes !== 0 && (
            <button
              type="button"
              onClick={() => onChange({ timezoneOffsetMinutes: 0 })}
              className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-zinc-200"
            >
              <RotateCcw className="h-3 w-3" />
              <span>±0hに戻す</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between rounded-lg bg-zinc-900/90 px-2.5 py-2 text-xs">
          <div className="text-zinc-400">
            <div className="text-[10px]">元Exif日時（非破壊保持）</div>
            <div className="font-mono text-zinc-300">{rawDatePreview || 'Exif日時なし'}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-zinc-400">印字プレビュー</div>
            <div className="font-mono font-semibold text-zinc-100">
              {exif.manualDateText?.trim() || computedDatePreview || '—'}
            </div>
          </div>
        </div>

        {/* 時差オフセット調整 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              時差オフセット
            </span>
            <span className="font-mono text-zinc-200">
              {formatOffsetHoursLabel(exif.timezoneOffsetMinutes)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange({
                  timezoneOffsetMinutes: Math.max(
                    TIMEZONE_OFFSET_MIN_MINUTES,
                    exif.timezoneOffsetMinutes - 60,
                  ),
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
            >
              -1h
            </button>

            <select
              value={exif.timezoneOffsetMinutes}
              onChange={(e) => onChange({ timezoneOffsetMinutes: Number(e.target.value) })}
              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
            >
              {TIMEZONE_OFFSET_OPTIONS.map((mins) => (
                <option key={mins} value={mins}>
                  {formatOffsetHoursLabel(mins)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onChange({
                  timezoneOffsetMinutes: Math.min(
                    TIMEZONE_OFFSET_MAX_MINUTES,
                    exif.timezoneOffsetMinutes + 60,
                  ),
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
            >
              +1h
            </button>
          </div>

          {photoCount > 1 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleApplyTimezoneAll}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/80 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-700"
              >
                {tzAppliedFlash ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>時差設定を全{photoCount}枚に適用しました</span>
                  </>
                ) : (
                  <span>
                    この時差（{formatOffsetHoursLabel(exif.timezoneOffsetMinutes)}）を全
                    {photoCount}枚に一括適用
                  </span>
                )}
              </button>
              <p className="mt-1 text-[10px] text-zinc-500">
                ※ 一括適用後も、書き出し前まで各画像ごとに個別で時差を微調整できます。
              </p>
            </div>
          )}
        </div>

        {/* 手動上書き */}
        <div className="pt-1">
          <FieldInput
            label="日時テキストの手動上書き（空欄なら上記を自動使用）"
            value={exif.manualDateText ?? ''}
            placeholder="例: 2026.11.30"
            onChange={(v) => onChange({ manualDateText: v.length > 0 ? v : null })}
          />
        </div>
      </section>
    </div>
  );
}

interface FieldInputProps {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

function FieldInput({ label, value, placeholder, onChange }: FieldInputProps) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-zinc-400">{label}</label>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
      />
    </div>
  );
}
