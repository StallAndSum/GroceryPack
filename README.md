# GroceryPack

**One more gram changes every tin in the basket.** A kitchen needs drained beans. The smaller tin costs more per gram, but the third tin is free. Can an agent recommend the cheapest combination that fits the recipe without treating a fraction of a tin as a purchase?

| Quantity needed | Small tins | Large tins | Cost | Excess |
|---|---:|---:|---:|---:|
| 600 g | 3 | 0 | £1.70 | 0 g |
| 601 g | 0 | 2 | £2.00 | 19 g |
| 1,221 g | — | — | infeasible | 1 g short |

The small tin yields 200 g at 85p, three in stock. The large tin yields 310 g at £1, two in stock. This is a fictional shop. No product or price data comes from a real retailer.

## Run the calculation

Use Node.js 24 in the repository root. The solver and independent test oracle need no dependencies.

```sh
node basket.mjs demo.json 600
node basket.mjs demo.json 601
node basket.mjs demo.json 1221
node test.mjs
```

Copy [demo.json](demo.json) to try your own basket. All measurements are integers. Enter demand in grams (0–1,000,000), drained grams per tin (1–5,000), price in pence (0–100,000), stock (0–20), and a boolean threeForTwo per type. Use 1–10 distinct types. Each complete trio of the same type gets a free tin when eligible. Offers do not stack or mix. Quantities follow input order. Results rank by cost, excess grams, tin count and then the quantity vector. A shortfall is in grams.

The solver retains the cheapest partial basket at each exact weight with deterministic ties. Future types cannot change the discounts on earlier types. The test oracle fully enumerates baskets, charging each tin separately. It checks 4,096 seeded comparisons, three boundary cases and six invalid yields. Both methods are intended for small baskets.

## Verify the Knowledge Image

[Rules](rules.json) explain yield, promotions and the worked boundary case. The Knolo receipt verifies retrieval of the rule for the query `basket proof whole tins`. The numerical results have a separate test above. A valid receipt cannot certify the arithmetic or any real price.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
```

After dependency installation the replay runs locally. It checks the published receipt with both CLI commands, rebuilds the image from the three topics in an isolated temporary home, checks byte equality, mounts the pinned image over stdio with @knolo/mcp, queries for the basket rule, and exports, verifies and cites a new redacted receipt. A fresh receipt can have a different ID and digest. The pin must match. To check only the archived proof after installation, run the following commands.

```sh
npx --no-install knolo receipt verify receipt.json --pack grocery.v5
npx --no-install knolo receipt cite receipt.json --pack grocery.v5
```

See [pin](pin.json), [verification](verify.txt), [citation](cite.txt) and [redacted receipt](receipt.json). To author a different pack, edit rules.json in your own copy and run `node replay.mjs --save`. That command overwrites the published evidence in that copy.

## Catch a stale agent answer

A reviewer can check three things independently. Does the archived receipt replay? Does the retrieved chunk actually contain the published whole-tin rule? Does a proposed answer match the solver for the current demand? Run these commands after the install step above.

```sh
node judge.mjs
node basket.mjs demo.json 600 > answer.json
node judge.mjs demo.json answer.json
```

The first command checks the pin, the exact retrieved rule and both saved CLI outputs. It tests rejection of a changed image and an incorrect digest using temporary in-memory copies. Then it prints five JSON lines. Watch the 600 g answer get rejected at 601 g even though the receipt still verifies. A correctly sized basket with a one-penny pricing error fails too.

To test another agent, save its proposed output as JSON with exactly the keys emitted by `basket.mjs`. Run `node judge.mjs input.json answer.json`. Exit code 0 accepts the answer, 2 rejects it and 1 reports a processing or evidence error. Verification only covers the archived rule retrieval. The caller supplies the stock, price and demand data. The solver checks the answer independently. Review the independent test oracle before relying on the model.

## Provenance

Original synthetic examples, scripts and rule text produced and tested by OpenAI Codex for StallAndSum. Knolo Open-Source Challenge #294, Lane 3. Apache-2.0. The only image inputs are the three rule texts. There are no private transcripts or sales records.
