# 手がかりの書き込み — 実装メモ

設計: `clue_notes_design.md`。テスト: `clue_notes_test.cjs`（`PORT=5191 node detail_loop/clue_notes_test.cjs [shotdir]`、preview サーバが必要）。

## 変更
- `src/main.js`
  - `CLUES` を `fact` + `reads[2]`（mark / cls / line / ok）に変更。自動で帳簿に入るのは `fact` のみ。
  - `G.notes = {id: 0|1}`。`resetWorld` で、チェックポイント再開は残し、最初からは消す（`G.ledger` と同じ）。
  - 状態 `'note'` と書き込み画面（`openNote` / `writeNote` / `closeNote`）。キー 1/2 で読みを選び、3 か Esc か「あとで」で閉じる。
  - 手紙（裏面つきは裏面）を閉じた直後、未記入なら書き込み画面が開く。Tab の帳簿の行（未記入・記入済みとも）をクリック（Enter / Space も可）でも開く。
  - 贈り物（`G.gift`）を入れた後は、画面が開かず、帳簿の行も編集不可。
  - 無線 `vaseHint` は、1 を「悪い」で書いた時に、2 と 6 が未発見なら鳴る。
  - 結果表に「読み解き n / 8」と先輩のひと言（8 / 5〜7 / 2〜4 / 0〜1）。
  - デバッグ用に `__snd.endingCard` を公開。
  - x / 8 は見つけた数のまま。通りの住人の行（`G.streetLine`）はそのまま。
- `src/hud.js`: `#note` レイヤー（帳簿と同じ紙）、帳簿の行（事実の小さな行と読みの行の2段）、未記入行、`.mentor`。
  - `.paper .mk` に `position:static` などを足した。`markers.js` の全体指定 `.mk{position:absolute}` が、紙の中の印に効いていたため。
- `src/level.js`: 慈善の缶を、居間の暖炉の上（マントルピース）の南端 (0.47, 1.2155, 3.12) に移した。
  - 1.7 倍の大きさ。時計やカードと離れていて、遠くからでも目に入る。
  - chit は y 1.22〜1.42。暖炉の判定は y 1.2 まで。ミンスパイの判定とは別の場所。
  - 缶を見ると、プロンプトが「慈善の缶」になる（確認済み）。
  - `'pies'` の判定行のコメントも直した。

## テスト結果
- `npx vite build`: エラー0。
- `clue_notes_test.cjs`: 全 PASS（書き込み画面が開く／2 を押すと `notes[1]===1`／「あとで」／行クリック／贈り物後の固定／チェックポイント再開で残る・最初からで消える／vaseHint／結果表 8・5・2・0 の各ひと言）。
- `tut_train_test.cjs`: ALL PASS。`op2_t7.cjs tut`: 不一致0、エラー0。`markers_test.cjs`: fails 0（手紙のあとに書き込み画面が開くようになったので、テスト側に「あとで」を押す1行を足した）。
- 撮影: `scratchpad/clue/` の `note_picker.png`、`ledger_written.png`、`tin_parlour.png`。バンドルは `dist/game.js`（vite build の出力）を `game.js` にコピーした。
