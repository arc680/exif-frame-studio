import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameSettings, PhotoItem } from '../../types';
import type * as CanvasRendererModule from '../../utils/canvasRenderer';
import { App } from '../../App';

vi.mock('../../utils/fileLoader', () => ({
  expandInputFiles: vi.fn(async (files: FileList | File[]) =>
    Array.from(files).map((file) => ({
      name: file.name,
      blob: file,
    })),
  ),
  loadPhotoItem: vi.fn(
    async (
      fileName: string,
      rawBlob: Blob,
      initialFrameSettings: FrameSettings,
    ): Promise<PhotoItem> => {
      const isPortrait = fileName.includes('portrait');
      return {
        id: `id-${fileName}`,
        originalName: fileName,
        sourceBlob: rawBlob,
        previewUrl: `blob:preview-${fileName}`,
        width: isPortrait ? 4000 : 6000,
        height: isPortrait ? 6000 : 4000,
        exif: {
          makeModel: isPortrait ? 'Sony A7IV' : 'Nikon Z 6_2',
          lensModel: isPortrait ? 'FE 50mm F1.4 GM' : 'NIKKOR Z 35mm f/1.8 S',
          focalLength: isPortrait ? '50mm' : '35mm',
          focalLength35mm: isPortrait ? '50mm' : '35mm',
          fNumber: isPortrait ? 'f/1.4' : 'f/1.8',
          exposureTime: '1/250s',
          iso: 'ISO 100',
          rawDateTime: '2026-11-30T10:00:00',
          manualDateText: null,
          timezoneOffsetMinutes: 0,
        },
        frameSettings: { ...initialFrameSettings },
      };
    },
  ),
}));

vi.mock('../../utils/canvasRenderer', async (importOriginal) => {
  const actual = await importOriginal<typeof CanvasRendererModule>();
  return {
    ...actual,
    renderFramedCanvas: vi.fn(
      async (
        _canvas,
        _source,
        _exif,
        frameSettings: FrameSettings,
        options: { targetWidth: number; batchAutoAspectRatio?: number },
      ) =>
        actual.calculateCanvasDimensions(
          6000,
          4000,
          frameSettings,
          options.targetWidth,
          options.batchAutoAspectRatio,
        ),
    ),
  };
});

async function uploadSampleTwoPhotos(user: ReturnType<typeof userEvent.setup>, container: HTMLElement) {
  const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement | null;
  expect(fileInput).not.toBeNull();

  const landscapeFile = new File(['landscape'], 'landscape.jpg', { type: 'image/jpeg' });
  const portraitFile = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' });
  await user.upload(fileInput!, [landscapeFile, portraitFile]);

  // サムネイルに2枚読み込まれるまで待機
  await screen.findByAltText('landscape.jpg');
  await screen.findByAltText('portrait.jpg');
}

describe('FrameTab and layout mode interaction flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('URL', {
      ...URL,
      revokeObjectURL: vi.fn(),
    });
  });

  it('shows Exif print toggle enabled in frame mode and disabled by default when switching to mixed mode', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await uploadSampleTwoPhotos(user, container);

    const exifCheckbox = screen.getByLabelText('Exifテキストを印字する');
    expect(exifCheckbox).toBeChecked();
    expect(screen.getByText('フォント')).toBeInTheDocument();
    expect(screen.getByText('印字項目の表示')).toBeInTheDocument();
    expect(screen.queryByText(/デフォルトOFF/)).not.toBeInTheDocument();

    // 擬似Mixedモードへ切替
    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));

    expect(screen.getByRole('button', { name: /Pure Black/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pure White/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /自動最適化/ })).toBeInTheDocument();

    const mixedCheckbox = screen.getByLabelText('Exifテキストを印字する');
    expect(mixedCheckbox).not.toBeChecked();
    expect(screen.queryByText('フォント')).not.toBeInTheDocument();
    expect(screen.queryByText('印字項目の表示')).not.toBeInTheDocument();
  });

  it('preserves Exif print state across Mixed -> Frame -> Mixed and Frame -> Mixed -> Frame transitions', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await uploadSampleTwoPhotos(user, container);

    // Mixedへ切替 → Exif印字をONにする
    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));
    expect(screen.getByLabelText('Exifテキストを印字する')).not.toBeChecked();
    await user.click(screen.getByLabelText('Exifテキストを印字する'));
    expect(screen.getByLabelText('Exifテキストを印字する')).toBeChecked();
    expect(screen.getByText('印字項目の表示')).toBeInTheDocument();

    // Mixed -> 額縁モード（額縁側はデフォルトON） -> Mixed（ONが保持されていること）
    await user.click(screen.getByRole('button', { name: /額縁モード/ }));
    expect(screen.getByLabelText('Exifテキストを印字する')).toBeChecked();

    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));
    expect(screen.getByLabelText('Exifテキストを印字する')).toBeChecked();
    expect(screen.getByText('印字項目の表示')).toBeInTheDocument();

    // 額縁モードでExif印字をOFFにする -> Mixed（ONのまま） -> 額縁モード（OFFが保持されていること）
    await user.click(screen.getByRole('button', { name: /額縁モード/ }));
    await user.click(screen.getByLabelText('Exifテキストを印字する'));
    expect(screen.getByLabelText('Exifテキストを印字する')).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));
    expect(screen.getByLabelText('Exifテキストを印字する')).toBeChecked();

    await user.click(screen.getByRole('button', { name: /額縁モード/ }));
    expect(screen.getByLabelText('Exifテキストを印字する')).not.toBeChecked();
  });

  it('applies all frame tab settings automatically to every photo in the batch', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await uploadSampleTwoPhotos(user, container);

    // 手動一括適用ボタンはなく、自動一括適用の案内が表示されていること
    expect(screen.queryByRole('button', { name: /現在のフレーム設定を/ })).not.toBeInTheDocument();
    expect(
      screen.getByText('※ 「比率・枠」タブの設定は読み込んだ全2枚に自動で一括適用されます。'),
    ).toBeInTheDocument();

    // 1枚目で 1:1 / Dark（黒枠） / Exif印字OFF を設定
    await user.click(screen.getByRole('button', { name: /^1:1/ }));
    await user.click(screen.getByRole('button', { name: /Dark（黒枠）/ }));
    await user.click(screen.getByLabelText('Exifテキストを印字する'));

    // 2枚目のサムネイルをクリックして切り替え
    await user.click(screen.getByAltText('portrait.jpg'));

    expect(screen.getByText('1080 × 1080 px')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Dark（黒枠）/ })).toHaveClass('bg-zinc-800');
    expect(screen.getByLabelText('Exifテキストを印字する')).not.toBeChecked();
  });

  it('unifies canvas dimensions and syncs background preset across mixed orientation photos', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await uploadSampleTwoPhotos(user, container);

    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));
    await user.click(screen.getByRole('button', { name: /Pure White/ }));

    // 1枚目（3:2横写真）でも混在バッチ基準の 1080 × 1350 px に統一される
    expect(screen.getByText('1080 × 1350 px')).toBeInTheDocument();

    // 2枚目（2:3縦写真）へ切り替えても同一サイズ＆Pure Whiteが同期されている
    await user.click(screen.getByAltText('portrait.jpg'));
    expect(screen.getByText('1080 × 1350 px')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pure White/ })).toHaveClass('bg-white');

    // 書き出しタブでもバッチサイズ統一が表示される
    await user.click(screen.getByRole('button', { name: /書き出し/ }));
    expect(screen.getByText('全2枚 同一サイズ統一')).toBeInTheDocument();
  });

  it('does not overwrite per-photo Exif metadata when batch frame settings change', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await uploadSampleTwoPhotos(user, container);

    // 比率・枠タブで設定を一括変更
    await user.click(screen.getByRole('button', { name: /擬似Mixedモード/ }));
    await user.click(screen.getByRole('button', { name: /^1:1/ }));

    // Exif編集タブへ切り替え、1枚目のカメラ名が保持されていることを確認
    await user.click(screen.getByRole('button', { name: /Exif編集/ }));
    expect(screen.getByDisplayValue('Nikon Z 6_2')).toBeInTheDocument();

    // 2枚目のサムネイルをクリックし、2枚目固有のカメラ名が保持されていることを確認
    await user.click(screen.getByAltText('portrait.jpg'));
    expect(screen.getByDisplayValue('Sony A7IV')).toBeInTheDocument();
  });
});
