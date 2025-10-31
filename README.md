# ファイル種別解析ツール

ファイルのマジックバイト（ファイルシグネチャ）を解析し、実際のファイル種別を検出するWebアプリケーションです。ファイル拡張子と実際のファイルタイプの不一致を検出できます。

## 機能

- **ファイルアップロード**: ブラウザから任意のファイルをアップロード
- **MIMEタイプ検出**: マジックバイトによる実際のファイルタイプの検出
- **ファイルヘッダ表示**: 先頭32バイトを16進数、ASCII、バイト配列で表示
- **不一致検出**: 拡張子と実際のファイルタイプが異なる場合に警告を表示

## 対応ファイル形式

### 画像ファイル
- **PNG** (image/png) - `89 50 4E 47 0D 0A 1A 0A`
- **JPEG** (image/jpeg) - `FF D8 FF`
- **GIF** (image/gif) - `47 49 46 38` (GIF8)
- **BMP** (image/bmp) - `42 4D` (BM)
- **WebP** (image/webp) - `52 49 46 46 ... 57 45 42 50` (RIFF...WEBP)

### ドキュメント
- **PDF** (application/pdf) - `25 50 44 46` (%PDF)

### 圧縮ファイル
- **ZIP** (application/zip) - `50 4B 03 04` / `50 4B 05 06` / `50 4B 07 08`
- **RAR** (application/x-rar-compressed) - `52 61 72 21` (Rar!)
- **7z** (application/x-7z-compressed) - `37 7A BC AF 27 1C`

### 音声・動画
- **MP3** (audio/mpeg) - `FF FB` / `FF F3` / `FF F2`
- **MP4** (video/mp4) - `66 74 79 70` (ftyp at offset 4)

### 実行ファイル
- **Windows EXE** (application/x-msdownload) - `4D 5A` (MZ)
- **ELF** (application/x-elf) - `7F 45 4C 46`

### その他
- **テキストファイル** (text/plain) - 印字可能なASCII文字のみ
- **不明なバイナリ** (application/octet-stream) - 上記以外

## 使い方

### 開発サーバーの起動

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開きます。

### ファイルの解析

1. 「ファイルを選択」ボタンをクリックしてファイルを選択
2. アップロードしたファイルの情報が自動的に表示されます
3. 実際のファイルタイプと拡張子が不一致の場合、警告が表示されます

## 技術スタック

- **Next.js 16.0.1** - Reactフレームワーク
- **React 19.2.0** - UIライブラリ
- **TypeScript** - 型安全な開発
- **Tailwind CSS v4** - スタイリング

## ドキュメント

### エンジニア向け技術資料

- **[SVG攻撃パターン実装ガイド](docs/SVG_ATTACK_PATTERNS.md)** - SVGを使った各種攻撃手法の詳細な実装例と防御策
  - 基本的なスクリプトインジェクション
  - イベントハンドラによる攻撃
  - Cookie窃取攻撃
  - 外部スクリプトの読み込み
  - フィッシング・リダイレクト攻撃
  - 総合的な防御策とコード例

### テストファイル

- **[test/README.md](test/README.md)** - 偽装ファイルとSVGサンプルの詳細説明

## 注意事項

このツールは教育・セキュリティ学習目的で作成されています。ファイル偽装の検出やマルウェア解析の初歩的な学習に利用できます。
