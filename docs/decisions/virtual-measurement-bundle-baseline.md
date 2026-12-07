# Vue virtualization measurement bundle reference

Date: 2026-12-07

The shared DOM virtualizer now selects an anchor from the current viewport and settles updates after the surface size commits. It carries an unapplied correction forward if measurements arrive before rendering. Masonry retains a lane directory and per-lane extents, and Grid aggregates observer entries by row.

These mechanisms increase the Vue virtual entry points used by List, Grid, Masonry and Spatial. In a matched Node 24 probe at 100,000 cards, one stable Masonry measurement kept the three unaffected lanes and allocated no full placement array. Twenty independent corrected states retained about 69 kB of heap after garbage collection, compared with about 168 MB for the previous shortest repacking. The measured closures keep their existing external dependency lists. Masonry adds its own lane index module.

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
