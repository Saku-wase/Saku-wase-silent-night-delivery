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
- Judging is two steps: first a **verdict** (いい子 or 悪い子), then a **gift** that matches it.

### Step 1: the verdict stamp (ledger, Tab)
- The bottom of the ledger has a verdict area with two rubber stamps: 「いい子」(key 1) and 「悪い子」(key 2). Click or key stamps the page with an ink-stamp animation (CSS only, no new shader programs).
- The stamp can be changed until the gift is given; after that it is locked. The other stamp fades.
- The first time the ledger opens with >= 3 clues read, the mentor explains the verdict area.
- Tutorial hint, once: the ledger is opened with the vase line unexplained (C1 read, neither C2 nor C6) -> mentor 「花瓶の行、本当にそうか？」.
- New game and checkpoint resets clear the verdict. The one exception: once the gift has been given, the verdict stays with the gift (it survives a checkpoint like the gift does), otherwise the score sheet would be inconsistent.

### Step 2: the stocking and the sack
- The stocking prompt with no verdict: 「まず帳簿（Tab）で判定しろ」. No hold-E, the sack does not open.
- With a verdict, hold-E opens the sack. It lists only the items that match the verdict (keys 1..n):
  - いい子: 手編みの布人形 / 絵本 / 陶器の人形
  - 悪い子: 石炭 / 小枝のむち (a birch rod, the Victorian tradition for naughty children)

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

## Verdict and sack items
The intended verdict is **いい子**: mostly good, wrongly blamed for the vase. 悪い子 is a wrong verdict (判定 ×).

| Verdict | Item | Gift mark | Result |
|---|---|---|---|
| いい子 | 手編みの布人形 (soft rag doll) | ◎ | **Best** |
| いい子 | 絵本 (storybook) | ○ | Fine |
| いい子 | 陶器の人形 (porcelain doll, the same face as the others) | △ | Creepy |
| 悪い子 | 石炭 (coal) | — | Sad |
| 悪い子 | 小枝のむち (birch rod) | — | Sad (variant) |

## Epilogue
A short scene: a still/slow shot through the window on Christmas morning, with captions and a mentor radio line, then a "次の家へ" teaser into house 2.
- **Rag doll:** Emily hugs it, and the mother finds the cat sitting in the vase spot. Mentor: 「……悪くない判断だ、新人」.
- **Storybook:** Emily reads quietly. Mentor: 「無難だな。帳簿の最後の行、読んだか？」.
- **Porcelain doll:** it joins the shelf of identical dolls; the last frame, all heads turned toward the window. Mentor: silence, then 「……次へ行くぞ」.
- **悪い子 + coal:** Emily cries holding the coal; the cat walks past the broken vase. Mentor: 「帳簿をちゃんと読め」.
- **悪い子 + birch rod:** Emily finds the rod and hides it under the bed; the cat sniffs the broken vase. Mentor: 「……帳簿をちゃんと読め」.

The music box keeps playing under every ending, so the mystery stays open.

## Score sheet
The mentor's handwritten ledger page:
- clues found (x/8);
- two marks: 判定 (○ when the verdict is いい子, × when 悪い子) and 贈り物 (◎ rag doll, ○ storybook, △ porcelain doll, — for coal and the birch rod);
- times seen;
- pies eaten, if that feature exists.

## Scope
- 8 clue props and notes, using canvas text textures for the notes and the chart.
- The ledger UI (Tab) with the verdict stamps.
- The sack menu UI (3 or 2 items depending on the verdict, with keyboard/mouse support).
- 5 epilogue variants (window shot, captions, radio).
- The score sheet.
- The "次の家へ" teaser.
