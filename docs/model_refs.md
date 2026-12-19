# モデルの参考画像（Gemini）

Blender でモデルを作る前に、Gemini で参考画像を作る。
- プロンプト：`tools/refs/prompts.json`。全体の画風（`style`）、図の形（`views`）、モデルごとの説明（`items`）。
- スクリプト：`tools/gemini_refs.py`。

## 使い方（自分のPCで）
```
pip install google-genai
export GEMINI_API_KEY=...        # https://aistudio.google.com/apikey で取得
python tools/gemini_refs.py --list                 # 一覧
python tools/gemini_refs.py                        # 段階A・Cの全部を2枚ずつ
python tools/gemini_refs.py --stage D              # 3軒目の分
python tools/gemini_refs.py --only music_box_monster -n 4
python tools/gemini_refs.py --print tom            # Gemini アプリに貼るための全文を表示
```
- 画像は `art/refs/<id>/<id>_<n>.png` に保存される。同じフォルダに、使ったプロンプトも `prompt.txt` として残る。
- すでにある画像は上書きしない。作り直すときは `--force` を付ける。
- 使うモデルは `--model` か、環境変数 `GEMINI_IMAGE_MODEL` で変えられる。既定は `gemini-2.5-flash-image`。

## 段階と中身
| 段階 | 中身 |
|---|---|
| A | 煙突の札、おもちゃのカメラ、小さなサンタ人形 |
| C | オルゴール、オルゴールの怪物、トム、ルーシー、罠の鈴、小麦粉の袋、はさみ、アルバム、子ども用ベッド |
| D | おもちゃ屋、クララ、大きな写真機、親のオルゴール、店の家具、塗りかけの人形、暗室、ジャック |
| opt | エミリーと主人公（作り直す場合） |

## 画像を選んだら
気に入った画像を、`art/refs/<id>/` に残したまま `<id>_pick.png` という名前で1枚コピーする。モデリングでは、その画像を見本にする。
