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
