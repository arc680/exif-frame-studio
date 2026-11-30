import { describe, expect, it } from 'vitest';
import {
  formatExposureTime,
  formatFNumber,
  formatFocalLength,
  formatIso,
  formatOffsetHoursLabel,
  formatShiftedDateTime,
  normalizeCameraName,
  toLocalDateTimeString,
} from '../exif';

describe('exif utilities', () => {
  it('normalizes camera make and deduplicates make in model', () => {
    expect(normalizeCameraName('NIKON CORPORATION', 'NIKON Z 6_2')).toBe('Nikon Z 6_2');
    expect(normalizeCameraName('SONY', 'ILCE-7M4')).toBe('Sony ILCE-7M4');
    expect(normalizeCameraName('FUJIFILM', 'X-T5')).toBe('FUJIFILM X-T5');
    expect(normalizeCameraName('Canon', 'Canon EOS R5')).toBe('Canon EOS R5');
    expect(normalizeCameraName('OM Digital Solutions', 'OM-1')).toBe('OM SYSTEM OM-1');
  });

  it('formats exposure time as fraction under 1s and decimal/integer >= 1s', () => {
    expect(formatExposureTime(1 / 250)).toBe('1/250s');
    expect(formatExposureTime(1 / 4000)).toBe('1/4000s');
    expect(formatExposureTime(0.5)).toBe('1/2s');
    expect(formatExposureTime(0.4)).toBe('0.4s');
    expect(formatExposureTime(2)).toBe('2s');
    expect(formatExposureTime(1.5)).toBe('1.5s');
  });

  it('formats aperture, focal length, and ISO', () => {
    expect(formatFNumber(1.4)).toBe('f/1.4');
    expect(formatFNumber(8)).toBe('f/8');
    expect(formatFocalLength(35)).toBe('35mm');
    expect(formatIso(100)).toBe('ISO 100');
    expect(formatIso([400])).toBe('ISO 400');
  });

  it('parses local date string without timezone drift', () => {
    expect(toLocalDateTimeString('2026:11:30 18:25:09')).toBe('2026-11-30T18:25:09');
    const localDate = new Date(2026, 10, 30, 9, 5, 3);
    expect(toLocalDateTimeString(localDate)).toBe('2026-11-30T09:05:03');
  });

  it('applies non-destructive timezone offset across day and year boundaries', () => {
    // 2026-12-31 22:30 に +3h (180分) -> 2027.01.01 01:30
    const newYearsEve = '2026-12-31T22:30:00';
    expect(formatShiftedDateTime(newYearsEve, 180, false)).toBe('2027.01.01');
    expect(formatShiftedDateTime(newYearsEve, 180, true)).toBe('2027.01.01 01:30');

    // 2026-03-01 01:15 に -3h (-180分) -> 2026.02.28 22:15
    const marchFirst = '2026-03-01T01:15:00';
    expect(formatShiftedDateTime(marchFirst, -180, false)).toBe('2026.02.28');
    expect(formatShiftedDateTime(marchFirst, -180, true)).toBe('2026.02.28 22:15');

    // 30分単位オフセット (+5h30m = 330分)
    expect(formatShiftedDateTime('2026-11-30T10:00:00', 330, true)).toBe('2026.11.30 15:30');
    expect(formatOffsetHoursLabel(330)).toBe('+5h30m');
    expect(formatOffsetHoursLabel(-420)).toBe('-7h');
    expect(formatOffsetHoursLabel(0)).toBe('±0h');

    // カメラ: 日本(UTC+9) → 撮影地: ホノルル(UTC-10) の -19h (-1140分)
    expect(formatShiftedDateTime('2026-11-30T14:30:00', -1140, true)).toBe('2026.11.29 19:30');
    expect(formatOffsetHoursLabel(-1140)).toBe('-19h');

    // 理論上の世界最大相対時差 ±26h (-1560分 / +1560分)
    expect(formatShiftedDateTime('2026-11-30T10:00:00', -1560, true)).toBe('2026.11.29 08:00');
    expect(formatShiftedDateTime('2026-11-30T10:00:00', 1560, true)).toBe('2026.12.01 12:00');
    expect(formatOffsetHoursLabel(-1560)).toBe('-26h');
    expect(formatOffsetHoursLabel(1560)).toBe('+26h');
  });
});
