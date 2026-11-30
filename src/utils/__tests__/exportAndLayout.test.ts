import { describe, expect, it } from 'vitest';
import { DEFAULT_FRAME_SETTINGS, PADDING_MAX, PADDING_MIN } from '../../constants/defaults';
import type { FrameSettings } from '../../types';
import { calculateCanvasDimensions, getEffectiveAspectRatio } from '../canvasRenderer';
import { buildExportFilename, stripExtension } from '../exporter';

describe('canvas dimensions and export filenames', () => {
  it('uses safe defaults for 4:5 feed and 3:4 profile grid compatibility', () => {
    expect(PADDING_MIN).toBe(5);
    expect(PADDING_MAX).toBe(10);
    expect(DEFAULT_FRAME_SETTINGS.aspectRatio).toBe('4:5');
    expect(DEFAULT_FRAME_SETTINGS.layout).toBe('minimal');
    expect(DEFAULT_FRAME_SETTINGS.paddingPercent).toBe(5);
    expect(DEFAULT_FRAME_SETTINGS.dropShadow).toBe(false);
  });

  it('calculates fixed aspect ratio dimensions for 1080px and 1440px widths', () => {
    const base: FrameSettings = { ...DEFAULT_FRAME_SETTINGS, layout: 'classic' };

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '3:4' }, 1080)).toEqual({
      width: 1080,
      height: 1440,
      effectiveRatio: '3:4',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '4:5' }, 1080)).toEqual({
      width: 1080,
      height: 1350,
      effectiveRatio: '4:5',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '1:1' }, 1440)).toEqual({
      width: 1440,
      height: 1440,
      effectiveRatio: '1:1',
    });

    expect(
      calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '1.91:1' }, 1080),
    ).toEqual({
      width: 1080,
      height: 565,
      effectiveRatio: '1.91:1',
    });

    expect(calculateCanvasDimensions(6000, 4000, { ...base, aspectRatio: '9:16' }, 1080)).toEqual({
      width: 1080,
      height: 1920,
      effectiveRatio: '9:16',
    });
  });

  it('forces original aspect ratio when layout is overlay', () => {
    const overlaySettings: FrameSettings = {
      ...DEFAULT_FRAME_SETTINGS,
      aspectRatio: '3:4',
      layout: 'overlay',
    };

    expect(getEffectiveAspectRatio(overlaySettings)).toBe('original');
    expect(calculateCanvasDimensions(6000, 4000, overlaySettings, 1080)).toEqual({
      width: 1080,
      height: 720,
      effectiveRatio: 'original',
    });
  });

  it('builds single and sequence export filenames cleanly', () => {
    expect(stripExtension('DSC_0012.JPG')).toBe('DSC_0012');
    expect(stripExtension('photo.2026.11.heic')).toBe('photo.2026.11');
    expect(buildExportFilename('DSC_0012.JPG')).toBe('DSC_0012_ig.jpg');
    expect(buildExportFilename('DSC_0012.JPG', 0, 5)).toBe('01_DSC_0012_ig.jpg');
    expect(buildExportFilename('DSC_0012.JPG', 9, 12)).toBe('10_DSC_0012_ig.jpg');
  });
});
