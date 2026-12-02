# Design: Good or Naughty? — House 1 (tutorial scale)

Decisions:
- House 1 is a tutorial: teach the judging mechanic with a small, self-contained case.
- Do NOT resolve the cellar / identical dolls / music box mystery. Leave it as an open thread.
- Fixed story. A wrong judgement changes the epilogue; it is not a failure.
- The 12/20 release has 2 houses. House 2 is designed separately.

## Mechanic
- Clues are read with E. Each one adds a handwritten line to **Santa's Ledger** (帳簿), opened with Tab.
- The first clue triggers the mentor radio, which explains the ledger.
- The tree present stays as it is (fixed).
- The **stocking** is the judgement: after the hold-E, a sack menu opens and you choose 1 of 4 items.

## Clues (8)
| # | Where | Content (Japanese in game) | Ledger line | Truth |
|---|---|---|---|---|
| C1 | Dining room, mantel | Mother's note: 「おばあさまの花瓶を割ったエミリーは、クリスマスのプディング抜き」, plus vase shards on the floor | 悪い？ 花瓶を割った | A red herring |
| C2 | Dining room, under the table near the shards | Muddy cat paw prints and grey fur on a shard | 猫の足跡……？ | The cat broke it |
| C3 | Kitchen wall | Chore chart with Emily's gold stars every day of December | いい 毎日お手伝い | Good |
| C4 | Playroom shelf | One identical doll with its hair hacked off, and sewing scissors | 悪い 人形の髪を切った | Genuinely naughty (small) |
| C5 | Stocking letter (existing; extend it) | 「あたらしいおにんぎょうがほしいです」 + small on the back: 「メイベルみたいな、やわらかいの。かたいお人形はこわい」 | 願い やわらかい人形 | Explains C4 |
| C6 | Parlour settee, under Emily's pillow (risky: right beside the sleeping Emily; reading it makes a small paper-rustle noise) | Diary page: 「おかあさまに　かびんのこと　いえなかった。ねこちゃんが　おこられるから。」 | いい　猫をかばって黙っていた | Good; confirms C1/C2 |
| C7 | Parlour, side table by the tree | Charity tin labelled 「まずしい人へ　エミリーより」, a few pennies inside | いい　おこづかいを寄付 | Good |
| C8 | Kitchen, west wall | Emily's small apron on a hook, sugar-mouse wrappers in the pocket, cook's note 「砂糖菓子のねずみが　また足りない」 | 悪い　砂糖菓子をつまみ食い | Naughty (small) |

The ledger count is x/8 (also on the score sheet). Clue reads, the ledger and the chosen gift survive a checkpoint restart; a restart without a checkpoint, or a new game, clears them.

The intended reading: mostly a good girl, wrongly blamed for the vase, with small naughty acts (the doll's hair, sugar mice), one of them explained by her fear of the hard dolls.

## Sack items (stocking)
| Item | Result |
|---|---|
| 手編みの布人形 (soft rag doll) | **Best** |
| 絵本 (storybook) | Fine |
| 陶器の人形 (porcelain doll, the same face as the others) | Creepy |
| 石炭 (coal) | Sad |

## Epilogue
A short scene: a still/slow shot through the window on Christmas morning, with captions and a mentor radio line, then a "次の家へ" teaser into house 2.
- **Rag doll:** Emily hugs it, and the mother finds the cat sitting in the vase spot. Mentor: 「……悪くない判断だ、新人」.
- **Storybook:** Emily reads quietly. Mentor: 「無難だな。帳簿の最後の行、読んだか？」.
- **Porcelain doll:** it joins the shelf of identical dolls; the last frame, all heads turned toward the window. Mentor: silence, then 「……次へ行くぞ」.
- **Coal:** Emily cries holding the coal; the cat walks past the broken vase. Mentor: 「帳簿をちゃんと読め」.

The music box keeps playing under every ending, so the mystery stays open.

## Score sheet
The mentor's handwritten ledger page:
- clues found (x/5);
- judgement (◎ / ○ / △ / ×);
- times seen;
- pies eaten, if that feature exists.

## Scope
- 5 clue props and notes, using canvas text textures for the notes and the chart.
- The ledger UI (Tab).
- The sack menu UI (4 items, with keyboard/mouse support).
- 4 epilogue variants (window shot, captions, radio).
- The score sheet.
- The "次の家へ" teaser.
