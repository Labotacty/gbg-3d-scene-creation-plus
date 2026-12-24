# GBG 3D Scene Creation Plus

[English](README.en.md)

Borri-es の **GBG 3D Scene Creation** を元にした、Labotacty による非公式の改造版です。Plus 1.0.0 では、エディターをオフラインで起動でき、テクスチャの PNG と貼り付け表を ZIP で保存できます。

任天堂とは無関係の非公式ツールです。

## 使い方

1. GitHub から ZIP をダウンロードして展開し、WebGL 対応ブラウザーで `index.html` を開きます。
2. 左上で日本語と英語を切り替えられます。既定は日本語です。モノを追加して色、大きさ、位置、回転を編集します。
3. **シーンを開く**で見本や既存の JSON を読み込み、**シーンを保存**で画像を含む JSON を保存します。バックアップや別のブラウザーへの移動には JSON を使ってください。

[小さな天文台](examples/little-observatory.json) は直方体・円柱・球を組み合わせた見本です。[道しるべ](examples/trail-markers.json) は同じ絵を異なる面と角度に貼り、片方の本体を隠しています。

## AG3D で Switch に入力する

1. エディターの **一覧レポート（View Report）** を開き、いちばん下の **Arduino用29バイト形式をコピー（Copy 29-byte Arduino Format）**を選びます。
2. コピーしたデータを AG3D スクリプトの `Scenery Data Space` に貼り付け、Arduino に書き込みます。
3. Arduino を Switch につなぎ、ゲームのプログラム画面を開きます。AG3D の案内で指定された開始ピンを GND に短絡して、入力を開始します。

[AG3D の案内スレッド](https://discord.com/channels/851450528944357437/1173229856599834804/1465693451063398668) · [元の GBG 3D Scene Creation の公開投稿](https://discord.com/channels/851450528944357437/1464643498153349404/1466123050759229726)

リンクを開くには、該当の Discord サーバーへの参加が必要です。

29バイト形式には形、色、大きさ、位置、回転が入ります。画像、貼り付け設定、本体の表示設定、グループは含まれません。本体を隠したモノも形と色が入るため、取り込み後に色つきのモノとして表示される場合があります。必要に応じてゲーム側で本体の表示を設定してください。

## テクスチャを貼る

1. モノを選択してテクスチャ欄で画像を読み込み、面、1枚の幅・高さ、回転、反転を設定して貼り付けます。**実機用**モードでは画像を 64×64 の実機パレットと透明に合わせられます。
2. **一覧レポート**で **使用テクスチャの PNG と貼り付け表を ZIP 保存**を選び、ZIP を展開します。
3. `placements.csv` を見ながら、ゲーム内のテクスチャノードンで PNG の絵を描き、対応するモノと面に貼り付けます。モノ番号は29バイトの出力順で、`z-` や `y-center` はモノのローカル軸です。幅・高さはメートル、回転は度です。同じ PNG 名の行は絵を共用できます。

ZIP は手作業用です。テクスチャはゲーム内で手作業で貼り付けます。プレビュー用の画像は、実機で使う前に色や解像度の調整が必要な場合があります。

## AI で作る

1. Node.js 24（npm 付き）を用意し、展開したフォルダーの直下で `npm install` を実行します。HTML エディターだけ使う場合はインストール不要です。
2. このフォルダーをプロジェクトとして Claude Code または Codex で開きます。Claude Code は `.mcp.json`、Codex は `.codex/config.toml` の `gbg-scene` を使います。初回はクライアントの案内に沿って、プロジェクトと MCP を確認してください。 [Claude Code の設定](https://code.claude.com/docs/en/mcp) · [Codex の設定](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)
3. AI に作りたいシーンを頼みます。AI は [AGENTS.md](AGENTS.md) の手順に沿って MCP で作成・検証し、フォルダー内の `data/` にシーン JSON を保存します。

依頼例

- 「円に沿って柱を8本並べた広場を作って。MCP で検証して `data/plaza.json` に保存して。」
- 「直方体の台に赤・青・黄の球を並べたシーンを作って。MCP で検証して `data/shapes.json` に保存して。」

完成したら `index.html` をブラウザーで開き、**シーンを開く**から保存された JSON を読み込みます。AI サービスの利用料金は利用者の負担です。


## ビルドとライセンス

Node.js 24 で `npm ci`、`npm run build` の順に実行すると `index.html` を生成できます。テストは `npm test` で実行でき、GitHub Actions でもビルドとテストを行います。

[MIT ライセンス](LICENSE)で配布します。元の作者は Borri-es、Plus の改造部分は Labotacty です。同梱ライブラリーのライセンスは [THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES) を参照してください。
