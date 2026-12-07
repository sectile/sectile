# Vue virtualization measurement bundle reference

Date: 2026-12-07

The shared DOM virtualizer now selects an anchor from the current viewport and settles updates after the surface size commits. It carries an unapplied correction forward if measurements arrive before rendering. Masonry retains a lane directory and per-lane extents, and Grid aggregates observer entries by row.

These mechanisms increase the Vue virtual entry points used by List, Grid, Masonry and Spatial. In a matched Node 24 probe at 100,000 cards, one stable Masonry measurement kept the three unaffected lanes and allocated no full placement array. Twenty independent corrected states retained about 69 kB of heap after garbage collection, compared with about 168 MB for the previous shortest repacking. The measured closures keep their existing external dependency lists. Masonry adds its own lane index module.

All emitted `@sectile/virtual` JavaScript increased from 157,981 bytes in version 0.16.4 to 172,139 bytes after the new Masonry directory, compact legacy round-robin measurement, width invalidation and atomic extent replacements. The package-wide ceiling is 173,000 bytes. The consumer fixtures continue to measure the entry points independently.

Update the following measured esbuild and Vite references. Each cell shows raw, gzip and Brotli bytes. The existing size-budget formula and granular closure checks continue to apply to each result.

| Entry | Bundler | Previous reference | New reference |
| --- | --- | ---: | ---: |
| grid | esbuild | 74861 / 22487 / 20159 | 78531 / 23704 / 21245 |
| grid | vite | 74916 / 22209 / 20001 | 78666 / 23420 / 21030 |
| list | esbuild | 67709 / 20280 / 18194 | 71347 / 21416 / 19220 |
| list | vite | 67826 / 20077 / 18050 | 71535 / 21189 / 19049 |
| masonry | esbuild | 70642 / 21052 / 18902 | 78865 / 23810 / 21382 |
| masonry | vite | 70787 / 20857 / 18717 | 79173 / 23579 / 21227 |
| spatial | esbuild | 65080 / 19891 / 17751 | 68548 / 21045 / 18819 |
| spatial | vite | 65330 / 19736 / 17653 | 68895 / 20917 / 18714 |

Live sizing policy changes add candidate validation, an observer mode transition and fresh bootstrap samples for Grid and Masonry. ScrollSpy shares the extent index whose lazy width invalidation added a small amount of emitted code. These follow-up measurements use the same module closures and external dependencies as the previous references.

| Entry | Bundler | Previous reference | New reference |
| --- | --- | ---: | ---: |
| ScrollSpy | esbuild | 19514 / 7196 / 6463 | 20611 / 7550 / 6770 |
| ScrollSpy | vite | 18973 / 6997 / 6294 | 20092 / 7361 / 6598 |
| Grid | esbuild | 78531 / 23704 / 21245 | 84638 / 25630 / 22996 |
| Grid | vite | 78666 / 23420 / 21030 | 84880 / 25449 / 22826 |
| Masonry | esbuild | 78865 / 23810 / 21382 | 84469 / 25580 / 22968 |
| Masonry | vite | 79173 / 23579 / 21227 | 84869 / 25416 / 22831 |

## Packed package and installed payload

The full workflow reported that Virtual exceeded its prior packed payload budget. A local consumer check using those exact workflow tarballs also found the absolute Virtual declaration limit and the relative Vue declaration limit. Both npm and pnpm resolved the existing dependency names and excluded optional peers.

Virtual declarations grew from 49,456 to 54,275 bytes. The new private Masonry lane module accounts for 1,789 declaration bytes. The snapshot versions and sizing mutations add public types. The absolute declaration ceiling moves from 50,000 to 55,000 bytes. The 175,000-byte source-map ceiling admits the measured 130,843 bytes. Virtual's combined JS, declaration and map payload grew from 327,304 to 357,257 bytes.

Vue 0.29.0 already shipped 850,005 declaration bytes against the historical 811,615-byte reference. The virtualizer options and declarations bring the measured result to 854,030 bytes. Keeping the lane index separate preserves its ownership. The two snapshot versions and sizing mutations require declarations whichever module owns the lane index. The packed references advance for Virtual and Vue. The existing installed-payload allowance admits both package-manager measurements.

## Adaptive scroll coverage

Directional prefetch reserves upcoming placements during native scroll. Layouts enforce the speculative budget, and Linear can reserve a bounded contiguous run after measuring a large shrink. The installed Virtual package adds one private prefetch helper shared by the layout strategies. Its JavaScript grows from 172,139 to 178,865 bytes and declarations grow from 54,275 to 55,695 bytes. Source maps use 136,254 bytes. The combined payload grows from 357,257 to 370,814 bytes, within the existing relative allowance. Set the absolute JavaScript ceiling to 180,000 bytes and the absolute declaration ceiling to 56,000 bytes. These bounds include the window, anchor, and measurement contracts without changing dependencies.

A fixed larger buffer increased the mounted rows at every speed. Publishing from the scroll handler could capture an older position than the following animation-frame callback. Directional prefetch keeps one ordinary publication and bounds speculative placements. The consumer measurement changes six references. The table reports raw, gzip and Brotli bytes.

| Entry | Bundler | Previous reference | New reference |
| --- | --- | ---: | ---: |
| Linear layout | esbuild | 18660 / 6037 / 5420 | 21143 / 6851 / 6160 |
| Linear layout | Vite | 2222 / 1002 / 878 | 2480 / 1128 / 992 |
| Vue VirtualList | esbuild | 71347 / 21416 / 19220 | 77268 / 23214 / 20819 |
| Vue VirtualList | Vite | 71535 / 21189 / 19049 | 77526 / 23018 / 20691 |
| Vue VirtualSpatial | esbuild | 68548 / 21045 / 18819 | 72105 / 22089 / 19722 |
| Vue VirtualSpatial | Vite | 68895 / 20917 / 18714 | 72448 / 21958 / 19614 |

## Native scrollbar jumps

An element scrollbar can move its viewport outside the rendered range before the browser presents the destination rows. Increasing the render window enough to span a scrollbar jump would break the placement budget. Sectile temporarily gives the element scrollport a transparent background image during native scrollbar interactions or a large uncovered jump. The scrollport shares the handler across connections. Its styles are restored after the interaction or the last disconnect. The recorded Chromium drag reduced full-viewport blanks from 45 frames to one. The existing package-level allowances admit the measured install. Four two-bundler references need to include the scrollport paint logic.

| Entry | Bundler | Previous reference | New reference |
| --- | --- | ---: | ---: |
| Vue VirtualGrid | esbuild | 84638 / 25630 / 22996 | 89660 / 27249 / 24397 |
| Vue VirtualGrid | Vite | 84880 / 25449 / 22826 | 89961 / 27071 / 24201 |
| Vue VirtualMasonry | esbuild | 84469 / 25580 / 22968 | 89914 / 27258 / 24452 |
| Vue VirtualMasonry | Vite | 84869 / 25416 / 22831 | 90365 / 27108 / 24295 |

## Grid prefetch admission and linear anchor parity

TrackGrid and PartitionedTrackGrid share a private region index. They check speculative track capacity and stop counting extra sparse row candidates when the budget is exhausted. An additional column segment can trigger a whole row-index query from outside a partitioned grid, so prefetch defers that query until viewport entry. In a 40,000-row density cliff, the expanded partitioned query fell from about 29 ms to 0.03 ms with the same three placements. Linear uses the viewport query's placement arithmetic for anchor-only reads. Fractional boundaries preserve anchor identity and offset across both axes and flows.

The Virtual payload grows by 6,810 bytes over the adaptive coverage measurement. The private region index and shared anchor geometry bring JavaScript to 181,617 bytes, declarations to 57,195 bytes, and source maps to 138,812 bytes. The historical packed allowance of 375,152 bytes falls below the measured 377,624 bytes. Advance only Virtual's packed reference and set its absolute JavaScript and declaration ceilings to 182,000 and 58,000 bytes. Across 588 measured esbuild and Vite bundles, every entry fits its current reference. Both package managers use the existing dependency tree.

## Shared repair after measurement

Grid and Masonry fill revealed space by submitting one bounded prefetch request after a large contraction. The existing candidate gates admit at most 128 extra placements. In the two-lane browser scenario, jumping into 450px estimates that measure 20px fills a 286px viewport in four frames. Before the shared repair, Chromium took 19 frames. A temporary reserve peaks at 166 items in the Chromium fixture and settles at the ordinary window. The Linear, Grid and Masonry prefetch walkers count actual extra placements at fractional boundaries while preserving the ordinary anchor. Element scrollports settle through an instant scroll write, so CSS smooth scrolling cannot defer the accepted viewport.

The additional repair and boundary checks bring Virtual to 188,023 JavaScript bytes, 58,086 declaration bytes, and 143,744 source-map bytes. The 389,853-byte payload fits the existing 396,538-byte relative allowance. Set the absolute JavaScript and declaration ceilings to 189,000 and 59,000 bytes. The packed reference from the previous pass still governs the relative allowance.

The Tabular grid adapter retains the shared grid region index and prefetch admission through its PartitionedTrackGrid dependency. The expanded bundle check advances the two references that exceeded their allowance. The table reports raw, gzip and Brotli bytes. Neither bundler adds an external dependency.

| Entry | Bundler | Previous reference | New reference |
| --- | --- | ---: | ---: |
| Tabular `createDataGridVirtualAdapter` | esbuild | 52368 / 15463 / 13839 | 59083 / 17592 / 15721 |
| Tabular `createDataGridVirtualAdapter` | Vite | 43181 / 12962 / 11605 | 48473 / 14689 / 13149 |
