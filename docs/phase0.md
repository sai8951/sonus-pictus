# Phase 0 実験記録

2026-12-23 · macOS 27.2.1 arm64 · ローカルHTTP · Playwrightのヘッドレス実行。実録音を観察する環境の動作確認で、特徴量の精度評価・独立評価ではない。合成データと許可された短いマイク入力だけを使用した。

## 解析経路

[Omnia API](https://github.com/sai8951/sonivestigia/blob/af952fc12b83cbbe7dc5d7083de4610778de959d/docs/omnia-api.md)と[実装](https://github.com/sai8951/sonivestigia/blob/af952fc12b83cbbe7dc5d7083de4610778de959d/src/sonivestigia/omnia/analysis.py)を照合した。dev/v020 の af952fc12b83cbbe7dc5d7083de4610778de959d を git archive で別ディレクトリへ展開し、Python 3.12、setuptools 84.2.1、SOURCE_DATE_EPOCH=1700000000 で setuptools.build_meta.build_wheel を実行。wheel の SHA-256 は `991f1b79b0a469343e31bfba6ad8a9425b708a1e8a24a2ffc31e3eb5d8fadca9`。読み込み時に一致を確認。Pyodide 0.28.0.dev0、NumPy 2.2.5 は Vox Picta の配布物から汎用ランタイムのみを複製した。

- 標準的な RIFF/WAVE の先頭 fmt チャンクがあれば記載レートをOfflineAudioContextに指定する。他は再生用AudioContextのレートでデコードする。decodeAudioDataが返すのは変換後のPCMであり、元レートとチャンネル数を保証できない形式には ? を表示する。動画は音声トラックだけを扱い、対応コーデックはOSとブラウザに依存する。
- マイクは3種の補正を false で要求する。getSettings の未報告値は ?。機器内蔵の処理までは判別できない。録音時間は取り込んだサンプル数÷処理レート。録音開始前の許可待ちなどは含まない。
- 各時刻でチャンネルの算術平均を取り、Float32に格納。逆相の成分は相殺し得る。解析と再生には同じモノラルPCMを使う。解析はWorkerから omnia.analyze または omnia.Stream の push と finish を呼ぶ。outputs=None。特徴量の追加加工は行わない。

## 時間と値

Omnia 内部で 22050 Hz に変換し、両端はゼロ埋め。中心時刻は i × 256 / 22050 秒。連続値は time_s、検出は attack_times_s で配置。波形はPCMのサンプル時刻。再生線はAudioContext時計と描画周期に追従する。スピーカーで実際に鳴る時刻とは出力バッファ等の差がある。

| 出力 | 意味・単位 |
|---|---|
| level | 1024点周期Hann重み付き平均二乗の平方根、線形振幅 |
| band_power | 8帯域の積分パワー、振幅²。合計はlevel² |
| band_share | 総パワーに対する各帯域の比 |
| centroid_hz | パワー重み付き平均周波数、Hz |
| flatness | 正規化ビンパワーに1e−15を加えた幾何平均と算術平均の比 |
| change | 直前との正規化パワースペクトルのL1距離の半分、0〜1。先頭と無音をまたぐ場合は0 |
| rise_db | 512点周期Hannの短窓パワーの正の変化、dB/hop。パワー下限1e−12 |
| score | riseから直前最大43個の中央値を引き、max(1 dB, 中央絶対偏差)で割る。下限0、非活動時0 |
| attack_frames | 閾値5超で左より大きく右以上のピークの絶対フレーム番号。以後4ホップ抑制。音源の識別はしない |

帯域境界は 0 / 125 / 250 / 500 / 1000 / 2000 / 4000 / 8000 / 11025 Hz。中心周波数で下端を含み最後のみ上端も含む。パワーが1e−12以下で share・centroid・flatness はNaN。元帯域外の解釈に注意。

表示のみ、各段の縦軸は全区間の最大絶対値に固定し、波形は正負対称。他は0始まり。同じ横画素に重なる値は有限値の最小〜最大を縦線で示し、欠測をまたぐ線は切る。連続値は再生位置に最も近いフレーム、波形は該当サンプルを有効数字5桁で表示。検出は表示範囲内の件数と先頭4件を併記する。詳細は拡大して確認する。

## 測定結果（旧 Texture 6125c75）

以下は改名前の測定記録。af952fc では解析モジュールのディレクトリ名と analyze の説明文だけが変更され、計算処理・出力・時間軸は共通。

同一の48 kHzモノラル合成PCM（各秒の前半を正弦波、後半を無音）を長さごとに新規Workerへ投入した。Batchの次に同じWorkerで4096サンプルずつ待機なしでStreamを実行した。単発の観測で、初期化・実行順・JIT・端末負荷の影響を含む。速度の優劣を確定する試験ではない。

| ブラウザ | 入力 | Batch ms | Stream ms | RTF 順に Batch / Stream | Wasm容量 MiB 両実行後 |
|---|---:|---:|---:|---:|---:|
| Chrome 159.0.8154.113 | 10秒 | 73.0 | 66.1 | 0.0073 / 0.0066 | 41.6 |
| 同上 | 300秒 | 1268.1 | 1644.6 | 0.0042 / 0.0055 | 103.0 |
| Playwright WebKit 26.5 | 10秒 | 96 | 62 | 0.0096 / 0.0062 | 41.6 |
| 同上 | 300秒 | 1206 | 1473 | 0.0040 / 0.0049 | 103.0 |

全4組で9出力と両時刻配列の長さ・値が一致した。各エンジン内で Object.is によりNaNを含めて比較した。異なるブラウザ間の浮動小数点の完全一致は調べていない。今回の範囲でSonivestigia側の再現可能な不具合は見つからなかった。

- Work は performance.now によるWorker内の呼び出し時間の合計。JS→Python変換、Stream生成・push・finishを含む。初期ロード、デコード、メッセージ待ち、出力配列結合・JS転送、描画は除く。Elapsed はWorkerで開始から解析終了までの待機込み時間。RTF = Work秒 / PCM秒。1未満は平均的に実時間より速いことを示す。全ブロックの締切や欠落なしを保証しない。
- Chrome 実マイクは約3秒で2.95467秒分、255フレーム。48 kHz、トラック1ch、Worklet入力2ch。getSettings で autoGainControl、noiseSuppression、echoCancellation はすべて false。Work 85.4 ms、RTF 0.0289、Elapsed 3043.2 ms、First 190.0 ms。Chrome仮想マイクはトラック44.1 kHz・2ch、PCM 48 kHz・2ch、3.43467秒、296フレーム、Work 51.2 ms、RTF 0.0149、First 129.4 ms。トラック設定と実際の処理形式は両方記録する必要がある。実マイク音声は保存していない。
- First はWorkerでの開始から初めて出力のあったpushの復帰まで（finishのみで出た場合は初回コールバックまで）。実マイクでは入力開始待ちも含む。Omniaの右側文脈512 / 22050 ≈ 23.22 msに加え、4096 / 48000 ≈ 85.33 ms単位で入力が届く。文脈はブロックに含まれ得るので単純加算はできない。ファイルのFirstは待機なしの計算時間である。物理的な発音から取得・出力までの遅延は共通時計の外部ループバックがなく測れない。画面への出力は録音停止後。
- Wasm容量は各呼び出し後の HEAPU8.byteLength。Streamは先行Batchの確保領域を再利用できる。個別ピーク、JSヒープ、ブラウザ全体の常駐量は測れない。5分の48 kHzモノラルFloat32だけで約54.9 MiB、連続出力と時刻（23列のFloat64）に約4.5 MiBを別途要する。UIは再生用PCMと全出力を保持し、結合時には一時コピーも作る。ストリーム自体の履歴が有限でもアプリの必要メモリは入力長と共に増える。数時間の録音やモバイルの上限は未検証。
- ChromeとWebKitで2秒のステレオWAV（44.1 kHz）およびMP4（AAC、デコード後48 kHz）を読み込み、各173フレームを確認。WAVで英語切替、再生位置の進行、1秒表示への拡大、Stream再解析も確認。WebKitはSafari本体とは異なり、マイクはChromeのみ確認。Firefox 153 Playwright版は起動時にmacOSで plugin-container.app の sandbox_extension_issue_file_to_process が Operation not permitted となりタイムアウト。アプリ自体の互換性は未判定。

## 再現

READMEのサーバーを起動し、Node 24、Playwright 1.62.1、Google Chrome、Playwright WebKit、FFmpegを用意する。以下はリポジトリ直下で実行する。

```sh
mkdir -p build
ffmpeg -f lavfi -i 'sine=frequency=440:duration=2' -ac 2 build/test.wav
ffmpeg -f lavfi -i color=size=160x90:duration=2 -i build/test.wav -c:v mpeg4 -c:a aac build/test.mp4
node tests/browser.cjs chromium webkit
```

Chromeは仮想マイクを使用する。物理マイクを約3秒使う追加検証は周囲の録音許可がある場合だけ `node tests/microphone.cjs` で行う。標準出力には設定と計測値を出す。

## 実録音の観察（旧 Texture 6125c75）

提供されたPDFの2ページから読み取った結果。約10.31秒の発声と拍手、889フレーム、Live Stream の Work 541.5 ms、RTF 0.0525、First 200.5 ms。音源自体は再解析していない。

- 約4〜6秒には level が緩やかに上下し、flatness が低く推移する部分がある。約8〜10秒には短く大きい level のピークが続き、centroid_hz と flatness も高くなる。持続的な発声と拍手の違いを調べる際に比較したい区間。個々の音節や拍手との対応は音声と同期して確認する必要がある。
- attack_frames は44件。先頭の2件は約0.012秒と0.139秒で、全体表示の波形では小さい区間にも検出がある。短窓パワーの相対的な上昇を拾うため、音節数・拍手数とは対応しない。背景音や入力開始の影響を切り分けるには、同じ設定で無発声区間を含め、該当時刻の level・rise_db・score を拡大して聴き比べる。PDFだけで誤検出とは判定できない。

## Omnia af952fc 移行確認

Chrome 159 と Playwright WebKit 26.5 で新しいwheelを読み込み、WAV・MP4の解析と再生位置・拡大表示を確認。10秒と300秒の合成PCMについて、両環境で Omnia のバッチとストリームの全9出力と時刻配列が一致した。今回のマイク検証はChromeの仮想入力のみ。

[実録音の観察 01 — 舌の音、拍手、水音など8組](recordings-01.md)

## 保存・シェアの確認

上記のtest.wavに加え、次の無音WAVを使って検証する。

```sh
ffmpeg -f lavfi -i anullsrc=r=48000:cl=mono -t 1 -c:a pcm_s16le build/zero.wav
node tests/share.cjs
```

ChromeとPlaywright WebKitで原寸PNG（1600×900）、1行タイトルの白帯付きPNG（1600×1046）、日英の無音画像と通常音声への切替を確認。OSの共有先への送信、実機の長押しメニューは未検証。
