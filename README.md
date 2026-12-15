# Linseed Foundry UI

A workshop of browser-native controls and original brass, slate and oiled-wood artwork. Allocation Balance is available; the gallery identifies any future concepts separately.

## Run locally

Serve the repository root with a static server:

```sh
python3 -m http.server 8000
```

The root gallery and [standalone Allocation Balance demo](./allocation-balance/) use the exact same browser module.

## Allocate a fixed total

```html
<script type="module" src="./allocation-balance/allocation-balance.js"></script>
<linseed-allocation-balance></linseed-allocation-balance>
```

Set `items` to 2–6 records with distinct `id` strings, non-empty `label` strings, nonnegative numeric `weight`, and optional Boolean `locked`. Initial weights are normalized to exactly 100 whole percentage points. Read a defensive copy from `items`. Choose a category by ID with `selected`, or call `setWeight(id, desired)` for a silent programmatic update that returns whether anything changed.

Pinning a category preserves its weight. The edited category takes the desired available share and unlocked peers share the remaining points proportionally, using largest remainders so the total stays exactly 100. When all peers have zero weight, the remainder splits equally, with leftover single points assigned in list order. A pinned category or sole unpinned remainder cannot be edited.

The native select, range and named Pin checkboxes provide a no-drag path. The brass rail also supports a captured pointer draft; release commits it and cancellation restores the prior range. Events are composed and bubbling: `linseed-input` for a draft, `linseed-allocation` for a committed edit or pin, and `linseed-cancel` for restoring a changed pointer draft. Each contains `{items,selected,total}`. Reduced motion keeps state and feedback without the balance travel.

## Verify

```sh
npm test
npm run test:packages
CHROME_PATH=/path/to/chromium npm run test:browser
```

Install checks work on local tarballs without network access. No hosted release or registry publication is available.

[Architecture](./docs/ARCHITECTURE.md) · [Project notice](./NOTICE.md) · [MIT license](./LICENSE)
