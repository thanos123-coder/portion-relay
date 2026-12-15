# Portion Relay

Plan how many batches of familiar meals to prepare when household attendance changes and later meals can use portions from earlier ones.

Tess plans dinner for five followed by lunch for three. Dinner makes four portions per batch and lunch can use dinner portions. Two dinner batches cover both meals. If one extra guest comes, lunch needs another portion from somewhere.

## Plan for one more guest

Each meal now has an extra-guest rehearsal that preserves existing servings and tests one additional batch within the limits. A fourth lunch guest goes short with the original limits. Allowing one lunch batch produces two portions, covers the guest and leaves one unused.

Each extra-guest trial shows revised transfers, including cancelled links, new portions and remaining capacity. Failed trials retain the original transfers.

![Portion Relay offline decision workspace](preview.png)

## Try it locally

Download and extract the source. Open [index.html](index.html) directly in a modern desktop browser. The example runs immediately. It needs no account, server or package installation.

1. Choose **Set baseline** below the inputs. Change one value in the sample and press **Calculate**. Compare the rows in each result tab.
2. Use **Open JSON** for a whole case, or replace individual tables with **Import CSV**. Choose **Paste cells** for tab-separated rows copied from a spreadsheet. Use the displayed headers or uncheck the header box and keep the exact order. The arrow buttons move rows when sequence or tie-breaking matters. Export CSV headers from the selected input tab. Match the displayed column names and the example’s cell types. Boolean fields use true or false. An imported table replaces the whole active table.
3. If your headers differ, choose **Match columns**. Load a comma, tab or semicolon file. Assign each field once using the preview of the first row. Extra columns are ignored. Press **Replace table** to apply the mapping. Undo and Redo step through up to twelve edits.
4. Save a workspace before closing the page. A results download contains computed tables only. Use JSON for exact values, or filter a table and export matches as CSV. Formula-like text in CSV receives a protective apostrophe. Direct printing includes all result tables up to 10,000 rows, 60,000 cells and four million text characters. Use a file export for larger runs.

## Read the decision

Select `guestTrials` in Results. Read each trial independently. Check whether fixed batches work, which meal could make one more batch and how many servings would remain missing or unused across the whole plan.

Filter guestTransfers by extraGuestAt and check covered. Use portions as the new amount on each link and change to identify what moves.

Existing transfers may be rearranged along approved links while previously served counts stay protected. Each trial adds one guest to just one meal. Only links used in the original or revised plan appear. Trials are independent and cannot be combined without recalculating the meal plan.

Click a result header once to sort, again to reverse, and a third time to restore the calculated order. With a baseline set, use the row menu to inspect additions, removals or the previous table. CSV exports follow the selected view and include matches across all pages. **Save HTML report** writes a script-free, printable copy of the complete current results, up to 50,000 rows and 24 million characters of table body markup. Results can contain private values. Check the report before sharing.

## Compare two cases

**Lunch can cook one batch** — Plan lunch for five and allow one two-portion lunch batch. Together with three dinner portions it covers everyone, using three batches in total.

Choose **Compare examples** to load the second case and inspect `plan`. The [scenario file](scenario.json) includes the changed input and expected rows. **Undo** brings your previous input back. **Start blank** clears all tables and removes the baseline. For a printable handoff choose **Save text report**. The report includes all results and limits. It can contain private information.

Compare unused portions at the source with remaining transfer capacity. Cooking more cannot help a later meal across a link already at its cap.

## Input reference

- **`meals`** · Give each meal a unique meal code, distinct positive order, nonnegative whole guests, positive portions per batch yield and nonnegative whole limit on batches.
  
  Headers — `meal`, `order`, `guests`, `yield`, `limit`
- **`links`** · Each from meal may supply a later to meal up to the whole quantity cap in portions. Add one row per approved pairing. A portion counts once.
  
  Headers — `from`, `to`, `cap`

The shared reader accepts up to 20,000 rows per table and 20,000 characters per text field. Imports and saved workspaces are limited to 8,000,000 bytes in UTF-8. Use a smaller case if a save fails. Results have a separate conservative limit of 64 million UTF-16 code units of indented JSON, with up to eight million per value. Product limits may be tighter. Start from [example.json](example.json). Keep personal data outside this repository.

## Example result

- `plan` · 2 sample rows
- `transfers` · 1 sample rows
- `linkUsage` · 1 sample rows
- `totals` · 1 sample rows
- `guestTrials` · 2 sample rows
- `guestTransfers` · 2 sample rows

First row of `guestTrials` from the included example

```json
{
  "meal": "Dinner",
  "order": 1,
  "revisedGuests": 6,
  "originalMissing": 0,
  "additionalMissingWithFixedBatches": 1,
  "action": "No one-batch recovery",
  "extraBatchAt": "",
  "extraProduced": 0,
  "totalMissingAfter": 1,
  "unusedAfter": 0
}
```

Read plan for batch counts and shortfalls, transfers for portions to set aside and totals for unused portions. Check every link before confirming guest counts. Add a guest and compare batch changes.

## Command line

Node.js 22 or newer is sufficient. There are no package dependencies.

```sh
node cli.mjs example.json
node cli.mjs --scenario --text
node cli.mjs --demo --csv guestTrials
node cli.mjs --scenario --compare --demo
node cli.mjs --demo --html > results.html
node cli.mjs --example > my-case.json
node cli.mjs my-case.json --replace meals=records.csv
npm test
```

Use `node cli.mjs revised.json --compare original.json` for row differences between saved cases. The last data command expects your own matching CSV file. Substitute `-` for the workspace path to read JSON from standard input. Use `--scenario --input` for the alternate workspace. Add `--input` to save a type-checked combined input instead of the results. For an optional local command, run `npm install --global .` in a trusted, extracted copy and use `portion-relay --demo`. Remove it with `npm uninstall --global portion-relay`.

## Method and limits

Try up to 10,000 batch combinations across at most 12 meals. For each, construct a flow network from produced portions to that meal and explicitly linked later meals, respecting caps. Use augmenting paths to maximize servings without double spending. Compare plans by fewest missing portions, then batches, then unused portions and input order.

Portions must be comparable sizes. Links describe household choices only. The tool makes no judgment about storage or suitability. Transfers cannot cascade through another meal.

Read the [product report](REPORT.md) for examples, adjacent projects and acceptance cases. This is an early local release. Validate recommendations independently.

## Development

Edit the decision logic in engine.mjs. The workspace module handles types, CSV and result validation. The CLI and standalone page share that calculation. Regenerate index.html and example.json with `npm run build`. The tests check generated artifacts and calculation behavior.

[Contributing](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md) · [MIT license](LICENSE)
