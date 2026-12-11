# stage/ : Blender で編集する市場跡（market ruin）のレイアウト

`stage/market.blend` が正（source of truth）です。ゲームが読むのは、そこから書き出した `src/stage/market.json` です。
当たり判定（collider）と隠れ判定（cover）は、物の位置から自動で作られます。

## 準備（最初の1回だけ）

- **Blender 4.5 LTS** を入れます。バージョンは `tools/stage_bpy_version` に書いてあります（4.5.x）。違うバージョンで保存すると、エージェント側で開けなくなることがあります。
- リポジトリを pull して、`stage/market.blend` を Blender で開きます（File > Open）。

## 画面の見方

- テンキーの `7` で真上から見下ろせます。右上のアウトライナーに、次のコレクションが並んでいます。
  - `10_buildings`：市場を囲む建物の箱です。赤い面が通り側の正面です。
  - `20_props`：屋台、荷車、木箱、樽などです。
  - `21_coverline`：南側の、しゃがんで隠れる列です（オレンジ）。
  - `23_lamps`：ガス灯です。
  - `30_strings`：吊りランタンの紐です。
  - `40_npc`：チュートリアルの開始位置、酔っぱらいの立ち位置、酔っぱらいの巡回路（線）です。
  - `50_tutorial`：手押し車と隠れ樽です。
- 灰色の `90_reference` は地面、道、路地の目印です。選べないようにしてあり、書き出しにも含まれません。
- 物の小さな三角の出っ張りが「正面」です。NPC の場合は、向いている方向を表します。

## 動かしてよいもの

- 物（20/21/23/50 の物）：`G` で移動し、`R` `Z` で水平に回転します。当たり判定と、隠れ判定（遮蔽）も一緒についてきます。
  - 当たり判定は 90° 単位でしか回りません。斜めに置いたものは、近い向きの箱になります。
- 箱の大きさ：屋台の幅はカスタムプロパティ `w`、木箱は `s` で変えます（オブジェクトのプロパティ → カスタムプロパティ）。物を `S` で拡大縮小すると、書き出しのときにエラーになります。
- 木箱の山など（`prop.cluster.*`、ワイヤーの箱）：親を動かすと中身がまとめて動きます。中身を1つずつ動かしても、当たり判定の箱は変わりません。
- 建物：`G` で移動し、`S` や編集モードで大きさを変えます。回転は 90° 単位だけです。
- 巡回路 `path.drunk_wander`：選んで `Tab` を押し、点を `G` で動かします。1番目の点が出発点です。点の追加は `E` です。
- 紐：`Tab` で両端の点を動かします。柱を動かしたときは、紐の端も合わせてください。
- 開始位置 `npc.tut_start` と酔っぱらい `npc.drunk_post`：`G` で動かし、`R` `Z` で向きを変えます。

## 増やす・消す

- `Shift+D` で、同じ種類の物を複製できます。名前の後ろに `.001` が付いても大丈夫です。
- 種類はカスタムプロパティ `type` で決まります。名前ではありません。
- 消すときは `X` を押します。ただし `tut.barrow` `tut.barrel` `npc.tut_start` `npc.drunk_post` `path.drunk_wander` の5つは消したり名前を変えたりしないでください。

## 触らないもの

- X 軸・Y 軸の回転
- `90_reference`
- カスタムプロパティの `col`（当たり判定の微調整用です。消すと標準の大きさに戻ります）

## 書き出しと push

1. 上のタブの **Scripting** を開き、テキスト `stage_export_run.py` を選んで ▶（Run Script）を押します。これで保存と書き出しが一度に行われ、`src/stage/market.json` が更新されます。エラーがあると、下の Info 欄（またはシステムコンソール）に理由が出ます。
2. ターミナル（または GitHub Desktop）で、次を実行します。
   ```
   git checkout -b claude/stage-<内容>
   git add stage/market.blend src/stage/market.json
   git commit -m "Stage: <変えたこと>"
   git push -u origin HEAD
   ```
3. Claude に「stage を確認して」と伝えてください。ビルド、当たり判定、チュートリアルのテストを回して、結果を報告します。

## 注意

- `.blend` は同時に二人が編集すると統合できません。編集を始める前に、PR に `stage-blend` ラベルが付いた作業が残っていないか確認してください（Claude に聞けば確認します）。
- 書き出しを忘れて `.blend` だけを push すると、検査（`npm run stage:check`）で止まります。
- 壊してしまったときは `git checkout -- stage/market.blend src/stage/market.json` で元に戻せます。

## 開発者向けメモ（エージェント用）

- Blender なしで検査：`npm run stage:check:fast`。bpy があれば `npm run stage:check`（.blend と JSON の完全一致まで見ます）。
- bpy は `npm run stage:env`（uv で `bpy==4.5.17`、Python 3.11、約1 GB）。`BLENDER=/path/to/blender` を設定するとそのバイナリを使います。
- 作り直し：`npm run stage:bootstrap`（JSON から .blend を生成）。`.blend` が衝突したら、手でマージせず JSON から作り直して書き出してください。
