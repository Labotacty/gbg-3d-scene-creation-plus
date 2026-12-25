# GBG 3D Scene Creation Plus

[English](README.en.md)

Borri-es の GBG 3D Scene Creation を元にした、Labotacty による非公式の改造版です。Plus 1.0.0 では、エディターをオフラインで起動でき、テクスチャの PNG と貼り付け表を ZIP で保存できます。

任天堂とは無関係の非公式ツールです。

## 使い方

1. GitHub から ZIP をダウンロードして展開し、WebGL 対応ブラウザーで `index.html` を開きます。
2. 左上で日本語と英語を切り替えられます。既定は日本語です。モノを追加して色、大きさ、位置、回転を編集します。
3. **シーンを開く**で見本や既存の JSON を読み込み、**シーンを保存**で画像を含む JSON を保存します。バックアップや別のブラウザーへの移動には JSON を使ってください。

[小さな天文台](examples/little-observatory.json) は直方体・円柱・球を組み合わせた見本です。[道しるべ](examples/trail-markers.json) は同じ絵を異なる面と角度に貼り、片方の本体を隠しています。

## Arduino などで取り込みたい人へ

手軽な方法は、Zert さん作の [ArduiNodon Importer v1.2](https://github.com/zertolurian/gbg-arduinodon) を使うことです。Importer 本体は同梱していません。

1. エディターの **一覧レポート** で **ArduiNodon 用の命令をコピー** を選びます。ファイルに保存することもできます。
2. 配布元から `ArduiNodon-Importer_v1-2.ino` をダウンロードし、`ArduiNodon-Importer_v1-2` フォルダーに入れて Arduino IDE で開きます。`NODON CODE SPACE` 内の `//PASTE YOUR NODON CODE HERE` の行にコピーした命令を貼り付けます。Importer の案内に沿って HID-Project を用意し、Arduino Leonardo など USB マウスをエミュレートできるボードに書き込みます。Arduino UNO は非対応です。
3. Arduino を Switch につなぎ、はじプロのプログラム画面で空き領域を用意します。必要に応じて Importer の `codeX` と `codeYorZ` を調整し、開始ボタンまたは No Button Mode で取り込みを開始します。No Button Mode を使うには、書き込む前にスケッチ上部の `#define NO_BUTTON` と `#define NO_BUTTON_DELAY` の2行をコメント解除します。詳細は [Importer の説明](https://github.com/zertolurian/gbg-arduinodon) を参照してください。

モノは「うごく」「こわれる」「こわす」をオフにして作ります。「モノ本体: 見えない」のモノは「見える」もオフにします。Importer は設定操作でモノをロックします。あとから編集する場合は、モノのロックを解除してください。グループはモノごとのワールド座標・回転・大きさに展開します。テクスチャはノードンを作り、面を設定し、透明以外で最も多い色（全透明なら透明）で塗ってからモノとれんけつします。同じ画像データと面の組は8個のモノまで共用します。サイズと回転は初期値です。位置は各テクスチャの最初の接続先に合わせます（実機未確認）。絵は ZIP の PNG を見ながらゲーム内で描いてください。カメラの設定は入りません。

1回の作業枠は19列×11行です。左上を (0,0) として、配置できない (17,0) と (18,0) を除き、モノとテクスチャを合計して最大207個です。既存のノードンを含めてゲーム内では512個まで、テクスチャは128個までです。ボードの容量によっては、さらに小分けにする必要があります。

[Arduino 用29バイト形式](docs/arduino-format.ja.md) は、一般公開されていない Arduino 用スクリプト AG3D と同じ形式です。

マイコンなどで Switch を操作するのは任天堂が認めた使い方ではありません。自己責任で行ってください。

## テクスチャを貼る

1. モノを選択してテクスチャ欄で画像を読み込み、面、1枚の幅・高さ、回転、反転を設定して貼り付けます。**実機用**モードでは画像を 64×64 の実機パレットと透明に合わせられます。
2. **一覧レポート**で **使用テクスチャの PNG と貼り付け表を ZIP 保存**を選び、ZIP を展開します。
3. `placements.csv` を見ながら、ゲーム内のテクスチャノードンで PNG の絵を描き、対応するモノと面に貼り付けます。モノ番号は29バイトの出力順で、`z-` や `y-center` はモノのローカル軸です。幅・高さはメートル、回転は度です。同じ PNG 名の行は絵を共用できます。

ZIP は手作業用です。テクスチャはゲーム内で手作業で貼り付けます。プレビュー用の画像は、実機で使う前に色や解像度の調整が必要な場合があります。

## AI で作る

1. Node.js 24（npm 付き）を用意し、展開したフォルダーの直下で `npm install` を実行します。HTML エディターだけ使う場合はインストール不要です。npm 11 では `esbuild` のインストールスクリプトについて警告が出ることがあります。そのままでビルドとテストは通ります。
2. リポジトリのフォルダー自体をプロジェクトとして Claude Code または Codex で開きます。親フォルダーから開くと、このリポジトリの MCP 設定が読み込まれません。Claude Code は `.mcp.json`、Codex は `.codex/config.toml` の `gbg-scene` を使います。初回はクライアントの案内に沿って、プロジェクトと MCP を確認してください。 [Claude Code の設定](https://code.claude.com/docs/en/mcp) · [Codex の設定](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)
3. AI に作りたいシーンを頼みます。AI は [AGENTS.md](AGENTS.md) の手順に沿って MCP で作成・検証し、フォルダー内の `data/` にシーン JSON を保存します。

依頼例

- 「円に沿って柱を8本並べた広場を作って。MCP で検証して `data/plaza.json` に保存して。」
- 「直方体の台に赤・青・黄の球を並べたシーンを作って。MCP で検証して `data/shapes.json` に保存して。」

完成したら `index.html` をブラウザーで開き、**シーンを開く**から保存された JSON を読み込みます。AI サービスの利用料金は利用者の負担です。


## ビルドとライセンス

Node.js 24 で `npm ci`、`npm run build` の順に実行すると `index.html` を生成できます。テストは `npm test` で実行でき、GitHub Actions でもビルドとテストを行います。

[MIT ライセンス](LICENSE)で配布します。元の作者は Borri-es、Plus の改造部分は Labotacty です。同梱ライブラリーのライセンスは [THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES) を参照してください。
