# Linseed Foundry UI

![Original brass balance and etched wood-grain workshop plate](assets/balance-study.svg)

[![Verify and deploy Pages](https://github.com/brajesh31-dev/linseed-foundry-ui/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/brajesh31-dev/linseed-foundry-ui/actions/workflows/pages.yml) · [MIT license](LICENSE)

A workshop of browser-native controls and original brass, slate and oiled-wood artwork. Three components are available: Allocation Balance, Specimen Tally, and Tolerance Gauge. The illustrations do not run physical equipment.

[Live gallery](https://brajesh31-dev.github.io/linseed-foundry-ui/) · [Architecture](docs/ARCHITECTURE.md) · [Accessibility](docs/ACCESSIBILITY.md) · [Release guide](RELEASE.md)

## Contents

- [Run locally](#run-locally)
- [Allocate a fixed total](#allocate-a-fixed-total)
- [Count specimens](#count-specimens)
- [Check a tolerance](#check-a-tolerance)
- [Verify](#verify)
- [Support and reporting](SUPPORT.md)
- [Install from GitHub Packages](#install-from-github-packages)

## Run locally

Serve the repository root with a static server:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/ to use all three instruments. The root gallery and [standalone Allocation Balance demo](./allocation-balance/) use the exact same browser module.

## Allocate a fixed total

```html
<script type="module" src="./allocation-balance/allocation-balance.js"></script>
<linseed-allocation-balance></linseed-allocation-balance>
```

Set `items` to 2–6 records with distinct `id` strings, non-empty `label` strings, nonnegative numeric `weight`, and optional Boolean `locked`. Initial weights are normalized to exactly 100 whole percentage points. Read a defensive copy from `items`. Choose a category by ID with `selected`, or call `setWeight(id, desired)` for a silent programmatic update that returns whether anything changed.

Pinning a category preserves its weight. The edited category takes the desired available share and unlocked peers share the remaining points proportionally, using largest remainders so the total stays exactly 100. When all peers have zero weight, the remainder splits equally, with leftover single points assigned in list order. A pinned category or sole unpinned remainder cannot be edited.

The native select, range and named Pin checkboxes provide a no-drag path. The brass rail also supports a captured pointer draft; release commits it and cancellation restores the prior range. Events are composed and bubbling: `linseed-input` for a draft, `linseed-allocation` for a committed edit or pin, and `linseed-cancel` for restoring a changed pointer draft. Each contains `{items,selected,total}`. Reduced motion keeps state and feedback without the balance travel.

## Count specimens

Import `./specimen-tally/specimen-tally.js` and add `<linseed-specimen-tally></linseed-specimen-tally>`. The native buttons record one `accepted`, `review` or `rejected` specimen. Assign `counts` to replace the baseline with three nonnegative integer counts (0–999), or read a defensive copy. `total` gives the sum. Undo restores the last recorded addition, retaining up to 100 local actions; programmatic baseline changes clear undo history. The user event `linseed-tally` contains `{counts,total,outcome,delta}` and is bubbling and composed. Programmatic `counts` and `undo()` are silent. [Standalone demo](./specimen-tally/).

Listen on the element to update a host summary after a button press or Undo.

```html
<script type="module" src="./specimen-tally/specimen-tally.js"></script>
<linseed-specimen-tally></linseed-specimen-tally>
<output id="batch-total">0</output>
<script type="module">
  const tally = document.querySelector("linseed-specimen-tally");
  const summary = document.querySelector("#batch-total");
  summary.value = tally.total;
  tally.addEventListener("linseed-tally", ({ detail }) => {
    summary.value = detail.total;
  });
</script>
```

## Check a tolerance

Import `./tolerance-gauge/tolerance-gauge.js` and add `<linseed-tolerance-gauge></linseed-tolerance-gauge>`. Set `values = {target,tolerance,reading}` in millimeters to two decimal places. Tolerance cannot be negative. The `result` property returns `{lower,upper,deviation,status}`, with status `below`, `within`, or `above`. The limits are inclusive, including when tolerance is zero. User edits emit bubbling and composed `linseed-tolerance` with `{values,result}`; programmatic changes do not. The diagram rescales to keep readings legible but the text retains exact limits. This is a range calculator, not a measuring device. [Standalone demo](./tolerance-gauge/).

## Verify

```sh
npm test
npm run test:packages
CHROME_PATH=/path/to/chromium npm run test:browser
```

Install checks work on local tarballs without network access. The [v1.0.0 release](https://github.com/brajesh31-dev/linseed-foundry-ui/releases/tag/v1.0.0) lists four package tarballs, a source ZIP and SHA256SUMS.

[Architecture](./docs/ARCHITECTURE.md) · [Accessibility](./docs/ACCESSIBILITY.md) · [Project notice](./NOTICE.md) · [MIT license](./LICENSE)

## Install from GitHub Packages

Authenticate the `@brajesh31-dev` namespace for GitHub Packages, then install an independent browser module:

~~~sh
npm install @brajesh31-dev/linseed-foundry-ui-allocation-balance
npm install @brajesh31-dev/linseed-foundry-ui-specimen-tally
npm install @brajesh31-dev/linseed-foundry-ui-tolerance-gauge
~~~

The umbrella package `@brajesh31-dev/linseed-foundry-ui` imports all three. Import browser modules client-side. GitHub Packages does not imply publication to public npm.
