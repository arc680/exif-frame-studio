import exifr from 'exifr';
import type { ExifData } from '../types';

const MAKE_NORMALIZATION_MAP: Array<[RegExp, string]> = [
  [/^nikon\b/i, 'Nikon'],
  [/^sony\b/i, 'Sony'],
  [/^canon\b/i, 'Canon'],
  [/^fujifilm\b/i, 'FUJIFILM'],
  [/^fuji\b/i, 'FUJIFILM'],
  [/^om\s*digital/i, 'OM SYSTEM'],
  [/^olympus\b/i, 'Olympus'],
  [/^panasonic\b/i, 'Panasonic'],
  [/^lumix\b/i, 'LUMIX'],
  [/^leica\b/i, 'Leica'],
  [/^ricoh\b/i, 'RICOH'],
  [/^pentax\b/i, 'PENTAX'],
  [/^sigma\b/i, 'SIGMA'],
  [/^hasselblad\b/i, 'Hasselblad'],
  [/^apple\b/i, 'Apple'],
  [/^google\b/i, 'Google'],
  [/^samsung\b/i, 'Samsung'],
  [/^xiaomi\b/i, 'Xiaomi'],
  [/^dji\b/i, 'DJI'],
];

function cleanSpaces(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

export function normalizeMakeName(make?: string): string {
  if (!make) return '';
  const trimmed = cleanSpaces(make);
  if (!trimmed) return '';

  for (const [pattern, normalized] of MAKE_NORMALIZATION_MAP) {
    if (pattern.test(trimmed)) {
      return normalized;
    }
  }

  return trimmed
    .replace(/\b(CORPORATION|CORP\.?|INC\.?|CO\.?,?\s*LTD\.?|LTD\.?|COMPANY|CAMERA\s*AG)\b/gi, '')
    .replace(/[,\s]+$/g, '')
    .trim();
}

/**
 * カメラメーカー名と機種名を表示用に正規化する。
 * 機種名先頭にメーカー名（大文字小文字問わず）が重複している場合は整理する。
 */
export function normalizeCameraName(make?: string, model?: string): string {
  const normalizedMake = normalizeMakeName(make);
  const rawModel = cleanSpaces(model ?? '');

  if (!normalizedMake && !rawModel) return '';
  if (!normalizedMake) return rawModel;
  if (!rawModel) return normalizedMake;

  const escapedMake = normalizedMake.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const makePrefixRegex = new RegExp(`^${escapedMake}(?=\\s|$)`, 'i');

  if (makePrefixRegex.test(rawModel)) {
    const strippedModel = rawModel.replace(makePrefixRegex, '').trim();
    return strippedModel ? `${normalizedMake} ${strippedModel}` : normalizedMake;
  }

  // 例: make="FUJIFILM", model="X-T5" / make="Canon", model="Canon EOS R5"
  const rawMakeFirstToken = cleanSpaces(make ?? '').split(' ')[0];
  if (rawMakeFirstToken) {
    const escapedToken = rawMakeFirstToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tokenRegex = new RegExp(`^${escapedToken}(?=\\s|$)`, 'i');
    if (tokenRegex.test(rawModel)) {
      const strippedModel = rawModel.replace(tokenRegex, '').trim();
      return strippedModel ? `${normalizedMake} ${strippedModel}` : normalizedMake;
    }
  }

  return `${normalizedMake} ${rawModel}`;
}

export function formatFocalLength(mm?: number): string {
  if (typeof mm !== 'number' || !Number.isFinite(mm) || mm <= 0) return '';
  const rounded = Number(mm.toFixed(1));
  return `${rounded}mm`;
}

export function formatFNumber(fNumber?: number): string {
  if (typeof fNumber !== 'number' || !Number.isFinite(fNumber) || fNumber <= 0) return '';
  const rounded = Number(fNumber.toFixed(1));
  return `f/${rounded}`;
}

export function formatExposureTime(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '';

  if (seconds < 1) {
    const denominator = Math.round(1 / seconds);
    if (denominator >= 2) {
      // 0.4s / 0.6s 等の割り切れない長め露出は小数表記、それ以外は分数表記
      const approx = 1 / denominator;
      if (seconds >= 0.35 && Math.abs(seconds - approx) > 0.04) {
        return `${Number(seconds.toFixed(1))}s`;
      }
      return `1/${denominator}s`;
    }
    return `${Number(seconds.toFixed(1))}s`;
  }

  return `${Number(seconds.toFixed(1))}s`;
}

export function formatIso(iso?: number | number[]): string {
  const val = Array.isArray(iso) ? iso[0] : iso;
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
  return `ISO ${Math.round(val)}`;
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

/**
 * DateオブジェクトまたはExif日時文字列を、タイムゾーン変換なしのローカル日時文字列 (YYYY-MM-DDTHH:mm:ss) に正規化する。
 */
export function toLocalDateTimeString(value: unknown): string | null {
  if (!value) return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = pad2(value.getMonth() + 1);
    const d = pad2(value.getDate());
    const hh = pad2(value.getHours());
    const mm = pad2(value.getMinutes());
    const ss = pad2(value.getSeconds());
    return `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
  }

  if (typeof value === 'string') {
    const match = value
      .trim()
      .match(/^(\d{4})[:-](\d{2})[:-](\d{2})[T\s](\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const [, y, m, d, hh, mm, ss] = match;
      return `${y}-${m}-${d}T${hh}:${mm}:${ss}`;
    }
  }

  return null;
}

/**
 * 元Exifのローカル日時に対して時差オフセット（分）を非破壊で加算し、表示文字列を返す。
 */
export function formatShiftedDateTime(
  rawDateTime: string | null,
  offsetMinutes: number,
  showTime: boolean,
): string {
  if (!rawDateTime) return '';

  const match = rawDateTime.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/,
  );
  if (!match) return '';

  const [, yStr, mStr, dStr, hhStr, mmStr, ssStr] = match;
  const baseUtcMs = Date.UTC(
    Number(yStr),
    Number(mStr) - 1,
    Number(dStr),
    Number(hhStr),
    Number(mmStr),
    Number(ssStr),
  );
  const shifted = new Date(baseUtcMs + offsetMinutes * 60_000);

  const datePart = `${shifted.getUTCFullYear()}.${pad2(shifted.getUTCMonth() + 1)}.${pad2(
    shifted.getUTCDate(),
  )}`;
  if (!showTime) {
    return datePart;
  }

  const timePart = `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
  return `${datePart} ${timePart}`;
}

export function formatOffsetHoursLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return '±0h';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const absMins = Math.abs(offsetMinutes);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  if (mins === 0) {
    return `${sign}${hours}h`;
  }
  return `${sign}${hours}h${pad2(mins)}m`;
}

export function createEmptyExifData(): ExifData {
  return {
    makeModel: '',
    lensModel: '',
    focalLength: '',
    focalLength35mm: '',
    fNumber: '',
    exposureTime: '',
    iso: '',
    rawDateTime: null,
    manualDateText: null,
    timezoneOffsetMinutes: 0,
  };
}

export async function extractExifData(blob: Blob): Promise<ExifData> {
  try {
    const parsed = (await exifr.parse(blob, {
      tiff: true,
      exif: true,
      gps: false,
      xmp: false,
      icc: false,
      iptc: false,
    })) as Record<string, unknown> | undefined;

    if (!parsed) {
      return createEmptyExifData();
    }

    const make = typeof parsed.Make === 'string' ? parsed.Make : undefined;
    const model = typeof parsed.Model === 'string' ? parsed.Model : undefined;
    const lensModel = typeof parsed.LensModel === 'string' ? cleanSpaces(parsed.LensModel) : '';
    const focalLength = formatFocalLength(
      typeof parsed.FocalLength === 'number' ? parsed.FocalLength : undefined,
    );
    const focal35Raw =
      typeof parsed.FocalLengthIn35mmFormat === 'number'
        ? parsed.FocalLengthIn35mmFormat
        : typeof parsed.FocalLengthIn35mmFilm === 'number'
          ? parsed.FocalLengthIn35mmFilm
          : undefined;

    const rawDateTime = toLocalDateTimeString(
      parsed.DateTimeOriginal ?? parsed.CreateDate ?? parsed.ModifyDate,
    );

    return {
      makeModel: normalizeCameraName(make, model),
      lensModel,
      focalLength,
      focalLength35mm: formatFocalLength(focal35Raw),
      fNumber: formatFNumber(typeof parsed.FNumber === 'number' ? parsed.FNumber : undefined),
      exposureTime: formatExposureTime(
        typeof parsed.ExposureTime === 'number' ? parsed.ExposureTime : undefined,
      ),
      iso: formatIso(parsed.ISO as number | number[] | undefined),
      rawDateTime,
      manualDateText: null,
      timezoneOffsetMinutes: 0,
    };
  } catch {
    return createEmptyExifData();
  }
}
