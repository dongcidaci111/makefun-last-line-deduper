# Last-Line Deduper: fastest Node 22 dedup

[![make.fun · u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/dongcidaci111/makefun-last-line-deduper/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/dongcidaci111/makefun-last-line-deduper/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the [make.fun](https://make.fun) bounty "Last-Line Deduper: fastest Node 22 dedup": keep one copy of every different line of a text file, the copy at its last occurrence, in order of those last places, byte-exactly, with as little CPU time as possible.

The program walks the file backwards, so the first sighting of a line from the end is its last occurrence. Lines of up to three bytes are recognised through direct-indexed tables; longer lines go through an open-addressing hash table with full byte comparison on collisions. Kept lines are compacted into the tail of the same buffer, which leaves them in input order with no second buffer.

Run it with Node.js 22:

```sh
node main.ts
```

It reads the one file in `/input` (or `$MAKEFUN_INPUT_DIR`) and writes the answer to `/output` (or `$MAKEFUN_OUTPUT_DIR`) with the same id and a `.out` suffix.
