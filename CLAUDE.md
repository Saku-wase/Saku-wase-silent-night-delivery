# SILENT NIGHT DELIVERY — 作業ルール（毎回必ず守る）

## ルール
1. **回答は必ず日本語で生成する。** 質問（AskUserQuestion の質問文・選択肢・説明を含む）、報告、確認、計画など、ユーザーに見せる文章はすべて日本語にする。コード、コミットメッセージ、エージェントへの指示は英語でよい。
2. **grill-me を毎回使う。** 依頼を受けたら作業に入る前に `grilling` スキル（`.claude/skills/grilling`）で、曖昧な点と決めるべき点を洗い出す。質問は番号付きでまとめて、推奨案を添えて聞く。決めることがなければ、そう一言伝えてから進める。
3. **モデルを使い分け、データ量を最小にする。**
   - 調査は Haiku、実装は Sonnet、設計と難しい判定は Opus。
   - エージェントの返答は150語以内。詳細は `detail_loop/` などのファイルに書かせる。
   - 統括役（メイン）は原則スクリーンショットを見ない。
4. **テストと評価は、先に項目を決める。** 撮るのは必要な視点だけにし、スクリーンショットとデータの使用量は最小限にする。
5. **成果物は GitHub のブランチで出す。**
   - 変更ごとに `claude/<内容>` ブランチを切り、ビルドを確認してから push する。
   - 報告はブランチのリンク、変更点3行程度、確認結果だけにする。
   - ユーザーの OK が出たら main にマージする。
   - 画像、artifact、zip は求められたとき、またはマージ後にだけ作る。
6. **そのほか、節約できることはすべて行う。** 同じ調査を繰り返さない。既存のスクリプトを使う。差分は短く要約する。

## プロジェクト早見表
- **概要**：Three.js r160 と Vite で作った一人称ステルスホラー。舞台は1888年のホワイトチャペル。itch.io で公開する予定。
- **ビルド**：`npm install && tools/make_json.sh && npx vite build` で `dist/` に出力する。開発サーバーは `npx vite --port 5180 --strictPort`。
- **itch.io 用 zip**：`cd dist && zip -qr ../silent-night-delivery-itch.zip . -x 'models/*.json'`
- **撮影スクリプト**（`PW=/opt/node-tools/node_modules/playwright/index.js` が必要）
  - 固定14視点：`node detail_loop/capture.cjs <出力先> [raw]`
  - ドローコール：`node detail_loop/drawcalls.cjs`
  - 指定した画面座標に写っているメッシュの判定：`detail_loop/probe.cjs`
- **ドローコールの上限**：屋外は約450、屋内は約400、三角形は500k以下。ダウンロードは30MB以下。
- **主なファイル**
  - `src/exterior.js`：こちら側の街並み
  - `src/lane.js`：向かい側の街並み
  - `src/clutter.js`：路上の小物
  - `src/puddles.js`：反射する水溜まり
  - `src/level.js`：家の中
  - `src/models.js`：GLB の配置と mergeStatic
  - `src/post.js`：グレーディング、SSAO、足元の霧
  - `src/main.js`
- **モデル**：Blender（bpy）のスクリプトは `tools/blender_*.py`、テクスチャの取得は `tools/fetch_tex.sh`（Poly Haven CC0）。クレジットは `CREDITS.md`。
- **これまでの経緯**：`detail_loop/STATE.md`（ディテールループ5周分の採点と未解決の課題）。
