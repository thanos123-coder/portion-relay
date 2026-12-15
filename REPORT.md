# Portion Relay

Household logistics · Product report · Version 0.2.0 · 15 December 2026

**Plan how many batches of familiar meals to prepare when household attendance changes and later meals can use portions from earlier ones.**

## Who would open it

Tess plans dinner for five followed by lunch for three. Dinner makes four portions per batch and lunch can use dinner portions. Two dinner batches cover both meals. If one extra guest comes, lunch needs another portion from somewhere.

## Plan for one more guest

An extra guest may join lunch after the dinner batches have been decided. Portion Relay optimizes the full calendar for one set of attendance counts. Changing those counts and rerunning can quietly alter earlier production, so it does not answer whether the existing batch plan can absorb another person or which single additional batch would help.

Each meal now has an extra-guest rehearsal that preserves existing servings and tests one additional batch within the limits.

Select `guestTrials` in **Results**. Read each trial independently. Check whether fixed batches work, which meal could make one more batch and how many servings would remain missing or unused across the whole plan.

**Worked example** — A fourth lunch guest goes short with the original limits. Allowing one lunch batch produces two portions, covers the guest and leaves one unused.

## Research and comparison

* [US EPA on planning meals at home](https://www.epa.gov/recycle/preventing-wasted-food-home) — The planning guidance links shopping quantities to meals actually eaten at home, intended use of leftovers and the number of people being served. A change in one sitting can affect demand at another.

* [Mealie meal planning features](https://mealie.io/documentation/getting-started/features/) — Mealie allows serving sizes to change per planned recipe and supports calendar notes for leftovers. Tracking portions already assigned to another meal is an extra constraint when testing an additional guest.

A calendar planner makes attendance changes easy to record. Portion Relay tracks explicit sharing limits between meals. Holding the selected batch counts fixed exposes whether spare servings can really reach the changed meal.

## Design and verification for version 0.2

Rehearse one extra guest at each meal separately. Show any additional shortage under the chosen batches. If needed, test one more batch from each permitted producer and identify the smallest extra production that covers the additional serving without increasing total unmet demand.

Protect the baseline servings per meal, add one serving at the selected meal and rerun the existing flow allocation. Try one additional batch at a time within production limits, comparing served totals to the baseline. Use yield then stable meal order for equal recoveries. With at most twelve meals this needs at most 156 additional small flow evaluations. Preserve direct links and their caps.

**Check this case** — The sample has eight servings for eight guests. A fourth lunch guest cannot be covered because dinner is at its limit and lunch cannot produce. Allow one lunch batch of two and the rehearsal should serve everyone with one unused portion. Increasing dinner production alone cannot bypass the three-portion lunch link.

Each rehearsal changes one headcount and can rearrange transfers while protecting earlier servings. No calculation determines food suitability or storage conditions.

**Implementation limits** — Existing transfers may be rearranged along approved links while previously served counts stay protected. Each trial adds one guest to just one meal.

## Follow-up review

Each extra-guest trial shows revised transfers, including cancelled links, new portions and remaining capacity. Failed trials retain the original transfers.

Filter guestTransfers by extraGuestAt and check covered. Use portions as the new amount on each link and change to identify what moves.

**Regression case** — Adding a guest at D redirects A’s portion from C to D and sends B’s spare portion to C. Closing that second link preserves the original transfer and leaves the guest uncovered.

Only links used in the original or revised plan appear. Trials are independent and cannot be combined without recalculating the meal plan.

## Alternate example · Lunch can cook one batch

Plan lunch for five and allow one two-portion lunch batch. Together with three dinner portions it covers everyone, using three batches in total.

Choose **Compare examples** in the app. It sets the built-in example as a baseline, loads the alternate inputs and selects the `plan` result. Review the changed rows. Use Undo to return to the previous input or Restore example to start over.

**Review tip** — Compare unused portions at the source with remaining transfer capacity. Cooking more cannot help a later meal across a link already at its cap.

## Why build a separate tool

Carry portions only along explicitly approved meal-to-meal links and compare batch counts, shortages and unused portions when guests confirm or cancel.

Try that task with [mealie-recipes/mealie](https://github.com/mealie-recipes/mealie) or your existing workflow as a benchmark. Include preparation time in the comparison. The specific question is whether the resulting decision is useful enough to repeat.

The GitHub screen used two queries. [`leftover meal planning stars:>=1000`](https://github.com/search?type=repositories&q=leftover+meal+planning+stars%3A%3E%3D1000) returned 0 of up to 12 leads. [`leftover meal planning in:name,description,topics stars:1..999`](https://github.com/search?type=repositories&q=leftover+meal+planning+in%3Aname%2Cdescription%2Ctopics+stars%3A1..999) returned 2 of up to 5 leads. The counts include unrelated results and may change. The comparison project was selected separately. Similar work may exist elsewhere.

## What to bring

* **`meals`** — Give each meal a unique meal code, distinct positive order, nonnegative whole guests, positive portions per batch yield and nonnegative whole limit on batches.

* **`links`** — Each from meal may supply a later to meal up to the whole quantity cap in portions. Add one row per approved pairing. A portion counts once.

Start with one small case that you can check by hand. Keep identifiers as text where the example uses text, including leading zeroes. Use consistent units throughout a case. Replace sample tables together so that references stay meaningful. Use aliases for personal records. When possible, work on copies with sensitive columns removed.

## How the decision works

Try up to 10,000 batch combinations across at most 12 meals. For each, construct a flow network from produced portions to that meal and explicitly linked later meals, respecting caps. Use augmenting paths to maximize servings without double spending. Compare plans by fewest missing portions, then batches, then unused portions and input order.

## What to do with the result

Read plan for batch counts and shortfalls, transfers for portions to set aside and totals for unused portions. Check every link before confirming guest counts. Add a guest and compare batch changes.

Keep a baseline before changing assumptions. Compare the rows affected by a single change and retain the original input with the decision. A reviewer should be able to reproduce the conclusion and point to the records behind it.

## Data reference

Input headers and cell types follow the bundled example.

* **`meals`** — `meal` (string), `order` (number), `guests` (number), `yield` (number), `limit` (number)

* **`links`** — `from` (string), `to` (string), `cap` (number)

The counts below compare the original example with the alternate case, in that order. Columns are those observed in the two runs. Other inputs can reveal additional diagnostics.

* **`plan`** · 2 → 2 rows. `meal`, `order`, `guests`, `batches`, `made`, `own`, `incoming`, `outgoing`, `served`, `missing`, `unused`.

* **`transfers`** · 1 → 1 rows. `from`, `to`, `portions`.

* **`linkUsage`** · 1 → 1 rows. `from`, `to`, `cap`, `used`, `remaining`.

* **`totals`** · 1 → 1 rows. `guests`, `produced`, `served`, `missing`, `batches`, `unused`.

* **`guestTrials`** · 2 → 2 rows. `meal`, `order`, `revisedGuests`, `originalMissing`, `additionalMissingWithFixedBatches`, `action`, `extraBatchAt`, `extraProduced`, `totalMissingAfter`, `unusedAfter`.

* **`guestTransfers`** · 2 → 2 rows. `extraGuestAt`, `covered`, `from`, `to`, `original`, `portions`, `change`, `remaining`.

## Components and data flow

1. **Workspace.** An offline page opens with editable sample data. The table editor handles adding, duplicating and removing records. Whole-workspace JSON preserves data types and supports a repeatable handoff. Load a table from a matching CSV or paste cells copied from a spreadsheet. Use Match columns to map renamed headers, semicolon exports or tab-delimited data and skip unused columns. When pasting without a header, follow the displayed column order.
2. **Input checks.** The example defines table names, required columns and cell types. A shared validator rejects malformed records before the product rules run. The decision engine applies the domain rules above. Errors must leave the input available for correction.
3. **Calculation.** A standalone JavaScript module consumes the supplied records. It makes no calls to remote services. The same calculation powers the command line and the browser edition so the example can become an automated regression check.
4. **Review.** Output tables retain detail for inspection. Filter the rows to investigate a particular case. Select a result header to sort, reverse or reset its order. Set a baseline and review the added and removed rows before acting. An empty table may mean no matching evidence, so interpret it alongside the other results and the stated limitations.
5. **Handoff.** Save the source workspace separately from the result. JSON preserves the calculated values. A CSV supplies a single result table for a spreadsheet. Direct printing includes all result tables together, up to 10,000 rows, 60,000 cells and four million text characters. Larger cases need a file export. The plain-text and static HTML reports include every current output table with the limitations. HTML export supports up to 50,000 rows and 24 million characters of table body markup. Anyone receiving those files can read their contents.
6. **Recovery.** The browser works in memory. An explicit workspace download provides a checkpoint that survives closing the page. A file must fit within 8 MB in UTF-8. Oversized saves are blocked. Results have a separate conservative budget of 64 million UTF-16 code units for indented JSON, with a limit of eight million per value. Split calculations that exceed it. Store it privately. Edits to the working copy do not change the external source files.

## Boundaries and failure modes

Portions must be comparable sizes. Links describe household choices only. The tool makes no judgment about storage or suitability. Transfers cannot cascade through another meal.

## Acceptance cases

With lunch production disabled, two batches cover five plus three through a cap of three. A sixth dinner guest leaves one missing overall. Removing the link leaves lunch three short.

Also check a malformed import, compare a repeated run with identical data and verify the saved result independently of screen formatting. Treat the cases above as a test specification. The automated test files define the checks actually run.

Product checks in `engine.test.mjs` include the following cases.

* Two batches meet both meals and three portions carry forward
* Adding a guest creates one shortfall until local production is enabled
* Incoming portions cannot be passed to another meal
* Removing links leaves later guests uncovered and backward links are invalid
* A flexible donor yields to a constrained donor through a residual path
* Capacity details include unused links and saturated links
* One additional lunch guest requires a local batch when the dinner link is full
* A single unused portion can be shared only along an approved link
* The smallest available yield wins and ties use meal order
* A pre-existing shortfall stays visible even when another meal has room
* An extra guest can require cancelling a transfer and using a second donor without another batch
* A successful extra batch records its outgoing portion and remaining capacity

## Pilot before broader release

Replay one week from the household’s meal calendar. Count spare portions discarded and unplanned batches under each approach.

Record setup time as well as time spent interpreting results. Ask a second person to work from the export without coaching. If the incumbent catches the same issues faster or the preparation cost exceeds the benefit, revisit the workflow before promotion. No pilot, adoption figure or future star count is implied.
