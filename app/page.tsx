"use client";

import { useState } from "react";

interface FileAnalysis {
  fileName: string;
  fileSize: number;
  detectedMimeType: string;
  declaredMimeType: string;
  fileExtension: string;
  headerBytes: number[];
  headerHex: string;
  headerAscii: string;
  signatureRange: { start: number; end: number } | null;
  signatureDescription: string;
}

interface SVGAnalysis {
  fileName: string;
  fileSize: number;
  hasScript: boolean;
  hasEventHandlers: boolean;
  hasExternalReferences: boolean;
  scriptContent: string[];
  eventHandlers: string[];
  externalUrls: string[];
  svgContent: string;
  svgDataUrl: string;
  dangerLevel: 'safe' | 'warning' | 'danger';
}

type TabType = 'file-analysis' | 'svg-security';

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabType>('file-analysis');
  const [analysis, setAnalysis] = useState<FileAnalysis | null>(null);
  const [svgAnalysis, setSvgAnalysis] = useState<SVGAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSvgPreview, setShowSvgPreview] = useState(false);

  // SVGをDOMに直接挿入する関数
  const handleShowSvgPreview = () => {
    setShowSvgPreview(true);
  };

  // SVGコードをハイライト表示する関数
  const highlightSvgCode = (code: string) => {
    let highlightedCode = code;

    // <script>タグをハイライト
    highlightedCode = highlightedCode.replace(
      /(&lt;script[^&]*&gt;[\s\S]*?&lt;\/script&gt;|<script[^>]*>[\s\S]*?<\/script>)/gi,
      '<span class="bg-red-200 dark:bg-red-900 text-red-900 dark:text-red-100 font-bold">$1</span>'
    );

    // イベントハンドラ属性をハイライト
    highlightedCode = highlightedCode.replace(
      /(on\w+\s*=\s*["'][^"']*["'])/gi,
      '<span class="bg-yellow-200 dark:bg-yellow-900 text-yellow-900 dark:text-yellow-100 font-bold">$1</span>'
    );

    // 外部参照をハイライト
    highlightedCode = highlightedCode.replace(
      /((href|src|data|xlink:href)\s*=\s*["']https?:\/\/[^"']*["'])/gi,
      '<span class="bg-blue-200 dark:bg-blue-900 text-blue-900 dark:text-blue-100 font-bold">$1</span>'
    );

    return highlightedCode;
  };

  const handleSVGFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setSvgAnalysis(null);
    setShowSvgPreview(false);

    try {
      const text = await file.text();

      // SVGの解析
      const hasScript = /<script[\s>]/i.test(text);
      const hasEventHandlers = /on\w+\s*=/i.test(text);
      const hasExternalReferences = /(href|src|data)\s*=\s*["']https?:\/\//i.test(text);

      // スクリプトタグの内容を抽出
      const scriptMatches = text.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) || [];
      const scriptContent = scriptMatches.map(s =>
        s.replace(/<script[^>]*>|<\/script>/gi, '').trim()
      );

      // イベントハンドラを抽出
      const eventMatches = text.match(/on\w+\s*=\s*["'][^"']*["']/gi) || [];
      const eventHandlers = eventMatches.map(e => e.trim());

      // 外部URLを抽出
      const urlMatches = text.match(/(href|src|data)\s*=\s*["'](https?:\/\/[^"']*)["']/gi) || [];
      const externalUrls = urlMatches.map(u =>
        u.match(/https?:\/\/[^"']*/)?.[0] || ''
      ).filter(Boolean);

      // 危険度判定
      let dangerLevel: 'safe' | 'warning' | 'danger' = 'safe';
      if (hasScript) {
        dangerLevel = 'danger';
      } else if (hasEventHandlers || hasExternalReferences) {
        dangerLevel = 'warning';
      }

      // SVGをData URLに変換（スクリプト実行のため）
      const svgBlob = new Blob([text], { type: 'image/svg+xml' });
      const svgDataUrl = URL.createObjectURL(svgBlob);

      const result: SVGAnalysis = {
        fileName: file.name,
        fileSize: file.size,
        hasScript,
        hasEventHandlers,
        hasExternalReferences,
        scriptContent,
        eventHandlers,
        externalUrls,
        svgContent: text,
        svgDataUrl,
        dangerLevel,
      };

      setSvgAnalysis(result);
    } catch (err) {
      setError('SVGファイルの解析中にエラーが発生しました');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setAnalysis(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);

      // ファイルの最初の32バイトを取得
      const headerBytes = Array.from(bytes.slice(0, 32));

      // Hexadecimal表示
      const headerHex = headerBytes
        .map(b => b.toString(16).padStart(2, '0'))
        .join(' ');

      // ASCII表示（印字可能文字のみ）
      const headerAscii = headerBytes
        .map(b => (b >= 32 && b <= 126) ? String.fromCharCode(b) : '.')
        .join('');

      // MIMEタイプの検出
      const mimeResult = detectMimeType(headerBytes);

      const result: FileAnalysis = {
        fileName: file.name,
        fileSize: file.size,
        detectedMimeType: mimeResult.mimeType,
        declaredMimeType: file.type || 'unknown',
        fileExtension: file.name.split('.').pop() || 'none',
        headerBytes,
        headerHex,
        headerAscii,
        signatureRange: mimeResult.signatureRange,
        signatureDescription: mimeResult.description,
      };

      setAnalysis(result);
    } catch (err) {
      setError('ファイルの解析中にエラーが発生しました');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-black p-8">
      <main className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">
            ファイルセキュリティ解析ツール
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            ファイルの偽装やSVGのセキュリティリスクを検出します
          </p>
        </div>

        {/* タブ切り替え */}
        <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg mb-6">
          <div className="flex border-b border-zinc-200 dark:border-zinc-700">
            <button
              onClick={() => setActiveTab('file-analysis')}
              className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                activeTab === 'file-analysis'
                  ? 'text-zinc-900 dark:text-zinc-50 border-b-2 border-zinc-900 dark:border-zinc-50'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-50'
              }`}
            >
              ファイル種別解析
            </button>
            <button
              onClick={() => setActiveTab('svg-security')}
              className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                activeTab === 'svg-security'
                  ? 'text-zinc-900 dark:text-zinc-50 border-b-2 border-zinc-900 dark:border-zinc-50'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-50'
              }`}
            >
              SVGセキュリティ検査
            </button>
          </div>
        </div>

        {/* ファイル種別解析タブ */}
        {activeTab === 'file-analysis' && (
          <>
            <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6 mb-6">
              <label className="block">
                <span className="sr-only">ファイルを選択</span>
                <input
                  type="file"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-zinc-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-zinc-900 file:text-white
                    hover:file:bg-zinc-700
                    dark:file:bg-zinc-50 dark:file:text-zinc-900
                    dark:hover:file:bg-zinc-200
                    cursor-pointer"
                />
              </label>
            </div>

            {loading && (
              <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6 text-center">
                <p className="text-zinc-600 dark:text-zinc-400">解析中...</p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-6 mb-6">
                <p className="text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            {analysis && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
                  <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                    ファイル情報
              </h2>
              <dl className="space-y-2">
                <div className="flex flex-col sm:flex-row">
                  <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                    ファイル名:
                  </dt>
                  <dd className="text-zinc-900 dark:text-zinc-100 break-all">
                    {analysis.fileName}
                  </dd>
                </div>
                <div className="flex flex-col sm:flex-row">
                  <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                    ファイルサイズ:
                  </dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">
                    {analysis.fileSize.toLocaleString()} bytes
                  </dd>
                </div>
                <div className="flex flex-col sm:flex-row">
                  <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                    拡張子:
                  </dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">
                    .{analysis.fileExtension}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                MIMEタイプ
              </h2>
              <dl className="space-y-2">
                <div className="flex flex-col sm:flex-row">
                  <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                    検出されたタイプ:
                  </dt>
                  <dd className="text-zinc-900 dark:text-zinc-100 font-mono">
                    {analysis.detectedMimeType}
                  </dd>
                </div>
                <div className="flex flex-col sm:flex-row">
                  <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                    宣言されたタイプ:
                  </dt>
                  <dd className="text-zinc-900 dark:text-zinc-100 font-mono">
                    {analysis.declaredMimeType}
                  </dd>
                </div>
                {analysis.detectedMimeType !== analysis.declaredMimeType &&
                 analysis.declaredMimeType !== 'unknown' && (
                  <div className="mt-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                    <p className="text-yellow-800 dark:text-yellow-200 text-sm">
                      警告: 検出されたMIMEタイプと宣言されたタイプが一致しません
                    </p>
                  </div>
                )}
              </dl>
            </div>

            <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                ファイルヘッダ (先頭32バイト)
              </h2>

              {analysis.signatureRange && (
                <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded">
                  <p className="text-blue-800 dark:text-blue-200 text-sm">
                    <strong>判定に使用したシグネチャ:</strong> {analysis.signatureDescription}
                  </p>
                </div>
              )}

              <div className="mb-4">
                <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                  16進数表示:
                </h3>
                <div className="bg-zinc-50 dark:bg-zinc-900 p-4 rounded font-mono text-sm overflow-x-auto">
                  <code>
                    {analysis.headerBytes.map((byte, index) => {
                      const isSignature = analysis.signatureRange &&
                        index >= analysis.signatureRange.start &&
                        index <= analysis.signatureRange.end;
                      return (
                        <span
                          key={index}
                          className={
                            isSignature
                              ? "bg-yellow-300 dark:bg-yellow-600 text-zinc-900 dark:text-zinc-100 font-bold px-0.5"
                              : "text-zinc-900 dark:text-zinc-100"
                          }
                        >
                          {byte.toString(16).padStart(2, '0')}
                          {index < analysis.headerBytes.length - 1 ? ' ' : ''}
                        </span>
                      );
                    })}
                  </code>
                </div>
              </div>

              <div className="mb-4">
                <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                  ASCII表示:
                </h3>
                <div className="bg-zinc-50 dark:bg-zinc-900 p-4 rounded font-mono text-sm overflow-x-auto">
                  <code>
                    {analysis.headerBytes.map((byte, index) => {
                      const isSignature = analysis.signatureRange &&
                        index >= analysis.signatureRange.start &&
                        index <= analysis.signatureRange.end;
                      const char = (byte >= 32 && byte <= 126) ? String.fromCharCode(byte) : '.';
                      return (
                        <span
                          key={index}
                          className={
                            isSignature
                              ? "bg-yellow-300 dark:bg-yellow-600 text-zinc-900 dark:text-zinc-100 font-bold"
                              : "text-zinc-900 dark:text-zinc-100"
                          }
                        >
                          {char}
                        </span>
                      );
                    })}
                  </code>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                  バイト配列:
                </h3>
                <div className="bg-zinc-50 dark:bg-zinc-900 p-4 rounded font-mono text-sm overflow-x-auto">
                  <code>
                    [
                    {analysis.headerBytes.map((byte, index) => {
                      const isSignature = analysis.signatureRange &&
                        index >= analysis.signatureRange.start &&
                        index <= analysis.signatureRange.end;
                      return (
                        <span key={index}>
                          <span
                            className={
                              isSignature
                                ? "bg-yellow-300 dark:bg-yellow-600 text-zinc-900 dark:text-zinc-100 font-bold px-0.5"
                                : "text-zinc-900 dark:text-zinc-100"
                            }
                          >
                            {byte}
                          </span>
                          {index < analysis.headerBytes.length - 1 ? ', ' : ''}
                        </span>
                      );
                    })}
                    ]
                  </code>
                </div>
              </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* SVGセキュリティ検査タブ */}
        {activeTab === 'svg-security' && (
          <>
            <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6 mb-6">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
                  SVGセキュリティ検査
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  SVGファイル内のスクリプト、イベントハンドラ、外部参照を検出します。
                  悪意のあるSVGファイルはスクリプト実行によりXSS攻撃を引き起こす可能性があります。
                </p>
              </div>
              <label className="block">
                <span className="sr-only">SVGファイルを選択</span>
                <input
                  type="file"
                  accept=".svg,image/svg+xml"
                  onChange={handleSVGFileChange}
                  className="block w-full text-sm text-zinc-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-zinc-900 file:text-white
                    hover:file:bg-zinc-700
                    dark:file:bg-zinc-50 dark:file:text-zinc-900
                    dark:hover:file:bg-zinc-200
                    cursor-pointer"
                />
              </label>
            </div>

            {loading && (
              <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6 text-center">
                <p className="text-zinc-600 dark:text-zinc-400">解析中...</p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-6 mb-6">
                <p className="text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            {svgAnalysis && (
              <div className="space-y-6">
                {/* 危険度サマリー */}
                <div className={`rounded-lg shadow-lg p-6 ${
                  svgAnalysis.dangerLevel === 'danger'
                    ? 'bg-red-50 dark:bg-red-900/20'
                    : svgAnalysis.dangerLevel === 'warning'
                    ? 'bg-yellow-50 dark:bg-yellow-900/20'
                    : 'bg-green-50 dark:bg-green-900/20'
                }`}>
                  <h2 className={`text-2xl font-semibold mb-4 ${
                    svgAnalysis.dangerLevel === 'danger'
                      ? 'text-red-900 dark:text-red-100'
                      : svgAnalysis.dangerLevel === 'warning'
                      ? 'text-yellow-900 dark:text-yellow-100'
                      : 'text-green-900 dark:text-green-100'
                  }`}>
                    {svgAnalysis.dangerLevel === 'danger' && '危険 ⚠️'}
                    {svgAnalysis.dangerLevel === 'warning' && '警告 ⚡'}
                    {svgAnalysis.dangerLevel === 'safe' && '安全 ✓'}
                  </h2>
                  <div className="space-y-2">
                    <p className={`font-medium ${
                      svgAnalysis.dangerLevel === 'danger'
                        ? 'text-red-800 dark:text-red-200'
                        : svgAnalysis.dangerLevel === 'warning'
                        ? 'text-yellow-800 dark:text-yellow-200'
                        : 'text-green-800 dark:text-green-200'
                    }`}>
                      {svgAnalysis.hasScript && 'このSVGファイルには実行可能なスクリプトが含まれています'}
                      {!svgAnalysis.hasScript && svgAnalysis.hasEventHandlers && 'このSVGファイルにはイベントハンドラが含まれています'}
                      {!svgAnalysis.hasScript && !svgAnalysis.hasEventHandlers && svgAnalysis.hasExternalReferences && 'このSVGファイルには外部参照が含まれています'}
                      {!svgAnalysis.hasScript && !svgAnalysis.hasEventHandlers && !svgAnalysis.hasExternalReferences && 'このSVGファイルは安全です'}
                    </p>
                  </div>
                </div>

                {/* ファイル情報 */}
                <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
                  <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                    ファイル情報
                  </h2>
                  <dl className="space-y-2">
                    <div className="flex flex-col sm:flex-row">
                      <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                        ファイル名:
                      </dt>
                      <dd className="text-zinc-900 dark:text-zinc-100 break-all">
                        {svgAnalysis.fileName}
                      </dd>
                    </div>
                    <div className="flex flex-col sm:flex-row">
                      <dt className="font-medium text-zinc-700 dark:text-zinc-300 sm:w-40">
                        ファイルサイズ:
                      </dt>
                      <dd className="text-zinc-900 dark:text-zinc-100">
                        {svgAnalysis.fileSize.toLocaleString()} bytes
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 検出された脅威 */}
                {(svgAnalysis.hasScript || svgAnalysis.hasEventHandlers || svgAnalysis.hasExternalReferences) && (
                  <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
                    <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                      検出された脅威
                    </h2>
                    <div className="space-y-4">
                      {svgAnalysis.hasScript && (
                        <div className="border-l-4 border-red-500 pl-4">
                          <h3 className="font-semibold text-red-900 dark:text-red-100 mb-2">
                            スクリプトタグ ({svgAnalysis.scriptContent.length}個)
                          </h3>
                          {svgAnalysis.scriptContent.map((script, index) => (
                            <div key={index} className="mb-2">
                              <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-1">
                                スクリプト #{index + 1}:
                              </p>
                              <pre className="bg-zinc-50 dark:bg-zinc-900 p-3 rounded text-xs overflow-x-auto">
                                <code className="text-red-600 dark:text-red-400">{script || '(空)'}</code>
                              </pre>
                            </div>
                          ))}
                          <p className="text-sm text-red-700 dark:text-red-300 mt-2">
                            ⚠️ SVG内のスクリプトは任意のJavaScriptコードを実行できます。
                            信頼できないソースからのSVGファイルは開かないでください。
                          </p>
                        </div>
                      )}

                      {svgAnalysis.hasEventHandlers && (
                        <div className="border-l-4 border-yellow-500 pl-4">
                          <h3 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
                            イベントハンドラ ({svgAnalysis.eventHandlers.length}個)
                          </h3>
                          <ul className="space-y-1">
                            {svgAnalysis.eventHandlers.map((handler, index) => (
                              <li key={index} className="bg-zinc-50 dark:bg-zinc-900 p-2 rounded text-sm font-mono">
                                <code className="text-yellow-700 dark:text-yellow-300">{handler}</code>
                              </li>
                            ))}
                          </ul>
                          <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-2">
                            ⚡ イベントハンドラ（onclick, onloadなど）は悪意のあるコードを実行する可能性があります。
                          </p>
                        </div>
                      )}

                      {svgAnalysis.hasExternalReferences && (
                        <div className="border-l-4 border-blue-500 pl-4">
                          <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
                            外部参照 ({svgAnalysis.externalUrls.length}個)
                          </h3>
                          <ul className="space-y-1">
                            {svgAnalysis.externalUrls.map((url, index) => (
                              <li key={index} className="bg-zinc-50 dark:bg-zinc-900 p-2 rounded text-sm break-all">
                                <code className="text-blue-700 dark:text-blue-300">{url}</code>
                              </li>
                            ))}
                          </ul>
                          <p className="text-sm text-blue-700 dark:text-blue-300 mt-2">
                            ℹ️ 外部リソースへの参照は、プライバシーリスクや追跡の可能性があります。
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SVG表示とコード */}
                <div className="bg-white dark:bg-zinc-800 rounded-lg shadow-lg p-6">
                  <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 mb-4">
                    SVG表示とコード
                  </h2>

                  {/* 警告メッセージと実行ボタン */}
                  {!showSvgPreview && (svgAnalysis.dangerLevel === 'danger' || svgAnalysis.dangerLevel === 'warning') && (
                    <div className={`p-4 rounded mb-4 ${
                      svgAnalysis.dangerLevel === 'danger'
                        ? 'bg-red-50 dark:bg-red-900/20 border-2 border-red-500'
                        : 'bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-500'
                    }`}>
                      <p className={`font-semibold mb-2 ${
                        svgAnalysis.dangerLevel === 'danger'
                          ? 'text-red-900 dark:text-red-100'
                          : 'text-yellow-900 dark:text-yellow-100'
                      }`}>
                        ⚠️ このSVGファイルは危険なコードを含んでいます
                      </p>
                      <p className={`text-sm mb-3 ${
                        svgAnalysis.dangerLevel === 'danger'
                          ? 'text-red-800 dark:text-red-200'
                          : 'text-yellow-800 dark:text-yellow-200'
                      }`}>
                        表示すると、以下の動作が実行されます：
                      </p>
                      <ul className={`text-sm list-disc list-inside mb-4 space-y-1 ${
                        svgAnalysis.dangerLevel === 'danger'
                          ? 'text-red-800 dark:text-red-200'
                          : 'text-yellow-800 dark:text-yellow-200'
                      }`}>
                        {svgAnalysis.hasScript && (
                          <li>スクリプトタグ内のJavaScriptコードが実行されます</li>
                        )}
                        {svgAnalysis.hasEventHandlers && (
                          <li>イベントハンドラ（onload等）が自動的に実行される可能性があります</li>
                        )}
                        {svgAnalysis.hasExternalReferences && (
                          <li>外部リソースへの接続が試みられます</li>
                        )}
                      </ul>
                      <p className={`text-sm font-medium mb-3 ${
                        svgAnalysis.dangerLevel === 'danger'
                          ? 'text-red-900 dark:text-red-100'
                          : 'text-yellow-900 dark:text-yellow-100'
                      }`}>
                        教育目的でのみ表示してください。実際の脅威を体験できます。
                      </p>
                      <button
                        onClick={handleShowSvgPreview}
                        className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
                          svgAnalysis.dangerLevel === 'danger'
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-yellow-600 hover:bg-yellow-700 text-white'
                        }`}
                      >
                        ⚠️ 危険を承知で表示する（スクリプトを実行）
                      </button>
                    </div>
                  )}

                  {/* SVGプレビュー */}
                  {showSvgPreview && (
                    <div className="mb-4">
                      <div className={`p-3 rounded mb-3 ${
                        svgAnalysis.dangerLevel === 'danger'
                          ? 'bg-red-50 dark:bg-red-900/20'
                          : svgAnalysis.dangerLevel === 'warning'
                          ? 'bg-yellow-50 dark:bg-yellow-900/20'
                          : 'bg-green-50 dark:bg-green-900/20'
                      }`}>
                        <p className={`text-sm font-medium ${
                          svgAnalysis.dangerLevel === 'danger'
                            ? 'text-red-800 dark:text-red-200'
                            : svgAnalysis.dangerLevel === 'warning'
                            ? 'text-yellow-800 dark:text-yellow-200'
                            : 'text-green-800 dark:text-green-200'
                        }`}>
                          {svgAnalysis.dangerLevel === 'danger' && '🚨 危険なSVGが表示されています - スクリプトが実行されました'}
                          {svgAnalysis.dangerLevel === 'warning' && '⚡ 警告: このSVGには潜在的なリスクがあります'}
                          {svgAnalysis.dangerLevel === 'safe' && '✓ 安全なSVGが表示されています'}
                        </p>
                      </div>
                      <div className="p-4 border-2 border-zinc-300 dark:border-zinc-600 rounded bg-white dark:bg-zinc-900">
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-3 font-medium">
                          SVGプレビュー（実際にレンダリング中 - スクリプト実行）:
                        </p>
                        <div className="flex items-center justify-center min-h-[200px] bg-zinc-50 dark:bg-zinc-800 rounded p-4">
                          <object
                            data={svgAnalysis.svgDataUrl}
                            type="image/svg+xml"
                            className="w-full h-[300px]"
                            aria-label="SVG Preview"
                          >
                            SVGを表示できません
                          </object>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowSvgPreview(false)}
                        className="mt-3 px-4 py-2 bg-zinc-600 hover:bg-zinc-700 text-white rounded font-medium transition-colors"
                      >
                        表示を隠す
                      </button>
                    </div>
                  )}

                  {/* 安全なSVGは自動表示 */}
                  {svgAnalysis.dangerLevel === 'safe' && (
                    <div className="mb-4">
                      <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded mb-3">
                        <p className="text-sm font-medium text-green-800 dark:text-green-200">
                          ✓ 安全なSVGです - 自動的に表示されています
                        </p>
                      </div>
                      <div className="p-4 border border-zinc-200 dark:border-zinc-700 rounded bg-white dark:bg-zinc-900">
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-3">プレビュー:</p>
                        <div className="flex items-center justify-center min-h-[200px] bg-zinc-50 dark:bg-zinc-800 rounded p-4">
                          <object
                            data={svgAnalysis.svgDataUrl}
                            type="image/svg+xml"
                            className="w-full h-[300px]"
                            aria-label="Safe SVG Preview"
                          >
                            SVGを表示できません
                          </object>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SVGコード */}
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
                      SVGソースコード
                    </h3>

                    {/* 凡例 */}
                    {(svgAnalysis.hasScript || svgAnalysis.hasEventHandlers || svgAnalysis.hasExternalReferences) && (
                      <div className="mb-3 p-3 bg-zinc-100 dark:bg-zinc-800 rounded border border-zinc-300 dark:border-zinc-600">
                        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                          ハイライト凡例:
                        </p>
                        <div className="flex flex-wrap gap-3 text-xs">
                          {svgAnalysis.hasScript && (
                            <div className="flex items-center gap-2">
                              <span className="inline-block w-4 h-4 bg-red-200 dark:bg-red-900 border border-red-400 dark:border-red-700 rounded"></span>
                              <span className="text-zinc-700 dark:text-zinc-300">
                                <strong className="text-red-600 dark:text-red-400">&lt;script&gt;</strong> タグ（最も危険）
                              </span>
                            </div>
                          )}
                          {svgAnalysis.hasEventHandlers && (
                            <div className="flex items-center gap-2">
                              <span className="inline-block w-4 h-4 bg-yellow-200 dark:bg-yellow-900 border border-yellow-400 dark:border-yellow-700 rounded"></span>
                              <span className="text-zinc-700 dark:text-zinc-300">
                                <strong className="text-yellow-600 dark:text-yellow-400">イベントハンドラ</strong>（onclick, onload等）
                              </span>
                            </div>
                          )}
                          {svgAnalysis.hasExternalReferences && (
                            <div className="flex items-center gap-2">
                              <span className="inline-block w-4 h-4 bg-blue-200 dark:bg-blue-900 border border-blue-400 dark:border-blue-700 rounded"></span>
                              <span className="text-zinc-700 dark:text-zinc-300">
                                <strong className="text-blue-600 dark:text-blue-400">外部参照</strong>（http/https URL）
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="bg-zinc-50 dark:bg-zinc-900 p-4 rounded overflow-x-auto border border-zinc-200 dark:border-zinc-700">
                      <pre className="text-xs leading-relaxed">
                        <code
                          className="text-zinc-900 dark:text-zinc-100"
                          dangerouslySetInnerHTML={{
                            __html: highlightSvgCode(
                              svgAnalysis.svgContent
                                .replace(/</g, '&lt;')
                                .replace(/>/g, '&gt;')
                            )
                          }}
                        />
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// MIMEタイプ検出関数
interface MimeDetectionResult {
  mimeType: string;
  signatureRange: { start: number; end: number } | null;
  description: string;
}

function detectMimeType(bytes: number[]): MimeDetectionResult {
  // ファイルシグネチャ（マジックバイト）による判定

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return {
      mimeType: 'image/png',
      signatureRange: { start: 0, end: 7 },
      description: 'PNG signature: 89 50 4E 47 0D 0A 1A 0A'
    };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return {
      mimeType: 'image/jpeg',
      signatureRange: { start: 0, end: 2 },
      description: 'JPEG signature: FF D8 FF'
    };
  }

  // GIF: 47 49 46 38 (GIF8)
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return {
      mimeType: 'image/gif',
      signatureRange: { start: 0, end: 5 },
      description: 'GIF signature: 47 49 46 38 (GIF8)'
    };
  }

  // PDF: 25 50 44 46 (%PDF)
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return {
      mimeType: 'application/pdf',
      signatureRange: { start: 0, end: 3 },
      description: 'PDF signature: 25 50 44 46 (%PDF)'
    };
  }

  // ZIP: 50 4B 03 04 or 50 4B 05 06 or 50 4B 07 08
  if (bytes[0] === 0x50 && bytes[1] === 0x4B &&
      (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)) {
    return {
      mimeType: 'application/zip',
      signatureRange: { start: 0, end: 3 },
      description: 'ZIP signature: 50 4B 03/05/07 04/06/08'
    };
  }

  // RAR: 52 61 72 21 (Rar!)
  if (bytes[0] === 0x52 && bytes[1] === 0x61 && bytes[2] === 0x72 && bytes[3] === 0x21) {
    return {
      mimeType: 'application/x-rar-compressed',
      signatureRange: { start: 0, end: 3 },
      description: 'RAR signature: 52 61 72 21 (Rar!)'
    };
  }

  // 7z: 37 7A BC AF 27 1C
  if (bytes[0] === 0x37 && bytes[1] === 0x7A && bytes[2] === 0xBC && bytes[3] === 0xAF) {
    return {
      mimeType: 'application/x-7z-compressed',
      signatureRange: { start: 0, end: 5 },
      description: '7z signature: 37 7A BC AF 27 1C'
    };
  }

  // MP3: FF FB or FF F3 or FF F2
  if (bytes[0] === 0xFF && (bytes[1] === 0xFB || bytes[1] === 0xF3 || bytes[1] === 0xF2)) {
    return {
      mimeType: 'audio/mpeg',
      signatureRange: { start: 0, end: 1 },
      description: 'MP3 signature: FF FB/F3/F2'
    };
  }

  // MP4: 66 74 79 70 (ftyp) at offset 4
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return {
      mimeType: 'video/mp4',
      signatureRange: { start: 4, end: 7 },
      description: 'MP4 signature: 66 74 79 70 (ftyp) at offset 4'
    };
  }

  // BMP: 42 4D (BM)
  if (bytes[0] === 0x42 && bytes[1] === 0x4D) {
    return {
      mimeType: 'image/bmp',
      signatureRange: { start: 0, end: 1 },
      description: 'BMP signature: 42 4D (BM)'
    };
  }

  // WebP: 52 49 46 46 ... 57 45 42 50
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return {
      mimeType: 'image/webp',
      signatureRange: { start: 0, end: 11 },
      description: 'WebP signature: 52 49 46 46 ... 57 45 42 50 (RIFF...WEBP)'
    };
  }

  // Windows Executable: 4D 5A (MZ)
  if (bytes[0] === 0x4D && bytes[1] === 0x5A) {
    return {
      mimeType: 'application/x-msdownload',
      signatureRange: { start: 0, end: 1 },
      description: 'Windows EXE signature: 4D 5A (MZ)'
    };
  }

  // ELF Executable: 7F 45 4C 46
  if (bytes[0] === 0x7F && bytes[1] === 0x45 && bytes[2] === 0x4C && bytes[3] === 0x46) {
    return {
      mimeType: 'application/x-elf',
      signatureRange: { start: 0, end: 3 },
      description: 'ELF signature: 7F 45 4C 46'
    };
  }

  // テキストファイルの可能性をチェック
  const isText = bytes.slice(0, Math.min(bytes.length, 32)).every(b =>
    (b >= 0x20 && b <= 0x7E) || b === 0x09 || b === 0x0A || b === 0x0D
  );

  if (isText) {
    return {
      mimeType: 'text/plain',
      signatureRange: null,
      description: 'All bytes are printable ASCII characters'
    };
  }

  return {
    mimeType: 'application/octet-stream',
    signatureRange: null,
    description: 'Unknown file type'
  };
}
