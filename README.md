# Exif Frame Studio

写真の Exif 情報（カメラ・レンズ・撮影設定・撮影日時）をレイアウトしたフレーム付き画像や、アスペクト比を揃えた SNS 投稿用画像をブラウザ上で作成・一括書き出しできる Web アプリケーションです。

画像処理・Exif 読み取り・HEIC 変換・ZIP 生成はすべてブラウザ内（クライアントサイド）で完結し、写真が外部サーバーへアップロードされることはありません。

## 主な機能

- **多様な入力フォーマット**: JPEG / PNG / WebP / HEIC・HEIF の読み込みに対応。複数ファイルや画像入り ZIP ファイルのドラッグ＆ドロップにも対応しています。
- **Exif 自動抽出と編集**: カメラ名・レンズ名・焦点距離（35mm 換算含む）・F値・シャッタースピード・ISO・撮影日時を自動取得。各項目は手動で上書きでき、撮影地に応じた非破壊タイムゾーン補正（-26h 〜 +26h、全写真への一括適用）も行えます。
- **2つのレイアウトモード**:
  - **額縁モード**: `Classic`（下部広め枠）/ `Minimal`（均等枠）/ `Overlay`（端オーバーレイ）の 3 スタイル、Light / Dark テーマ、余白幅（5〜10%）、ドロップシャドウ、フォント（サンセリフ / セリフ / 等幅 Mono）、カスタム署名、各種アスペクト比（`4:5`, `3:4`, `1:1`, `1.91:1`, `9:16`, `Original`）を設定可能。
  - **擬似Mixedモード**: 縦横比の異なる複数写真を同じキャンバス比率に収める枠なし混在風レイアウト（自動最適化 / 固定比率、黒 / 白背景、Exif 印字 ON/OFF）。
- **高画質リサイズ＆一括書き出し**: 出力横幅（1080px / 1440px）、JPEG 品質（0.85〜0.90）、出力シャープネスを指定して、単体 JPEG ダウンロードまたは全写真の ZIP 一括書き出しが可能です。
- **設定の保存**: フレーム設定・書き出し設定はブラウザの `localStorage` に自動保存されます。

## 技術スタック

- **フロントエンド**: React 18, TypeScript, Vite 6, Tailwind CSS v4
- **画像・Exif・アーカイブ処理**: `exifr`, `heic2any`, `jszip`, `lucide-react`
- **テスト**: Vitest, Testing Library, jsdom
- **デプロイ**: GitHub Actions による GitHub Pages 自動デプロイ（`.github/workflows/deploy-pages.yml`）

## 開発セットアップ

Node.js 22 以上を推奨します。

```bash
# 依存パッケージのインストール
npm ci

# 開発サーバーの起動
npm run dev
```

### その他のコマンド

```bash
# テストの実行
npm test

# 型チェックと本番ビルド
npm run build

# ビルド結果のローカルプレビュー
npm run preview
```

## ディレクトリ構成

```text
src/
├── components/        # UI コンポーネント（DropZone, PreviewCanvas, ControlPanel, タブ群など）
├── constants/         # デフォルト設定・選択肢定義
├── hooks/             # スタジオ状態管理フック（usePhotoStudio）
├── types/             # TypeScript 型定義
└── utils/             # Exif 解析、Canvas 描画、HEIC/ZIP 読み込み、書き出し、ストレージ
```

開発プロセスの共通ルールは `AGENTS.md`、プロジェクト固有情報は `PROJECT.md` を参照してください。
