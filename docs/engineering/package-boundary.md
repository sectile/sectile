# Package boundary

## December 2026 Opus styled tier

`@sectile/opus` joins the repository as a styled presentation tier above Vue,
imported from a standalone package as described in
`docs/engineering/proposals/ui-consolidation.md`. It is Vue-only. It owns
visual composition, styles, design tokens, themes, and its Vite and Nuxt
integrations. It has no semantic authority: interaction state and transitions
stay with Core, the domains, DOM, and Vue, and Opus reaches them only through
public subpaths of Vue, Core, and the domains. It imports neither DOM nor
Terminal.

The tier adds no dependency to an existing package, so the bundle, install, and
source-map baselines of the existing packages must not change when it lands.
Opus receives its own JavaScript and CSS bundle, install, and source-map
baselines when it joins those gates. They are new measurements, not comparisons
against an earlier ceiling, because the imported package recorded none. The
package-structure manifest and `verification/semantic-authority.json` classify
Opus as a presentation owner once the package exists in the workspace.

## December 2026 components that bring only their own code

A bundler keeps a value that a module makes while it loads, unless the call that makes it has
a pure mark. About 140 modules of Vue and Opus had none on some of their values, so a component
brought the others of its file and everything they use: a page that loads all modules of Vue
and uses none kept 500,071 bytes of them, and of Opus 515,287. The build now marks the values
of every package that lists no JavaScript among its side effects, and holds a value that reads
an object in a pure function, whose one mark covers every call in it. The same step used to drop
the marks that Vue writes as `#__PURE__`.

What is left was code that only one setting needs. The tabs, the tags and the columns of a
table whose order can change fetch reordering once they have appeared. Until then they show
the same content at the same size, a column moves with the keyboard, and the control with the
focus keeps it.

Bytes with gzip, without Vue, for an import from `@sectile/opus` with Vite:

| Import | Before | At once | Later |
| --- | ---: | ---: | ---: |
| `TreeView` | 81,536 | 31,729 | |
| `CheckboxTree` | 82,292 | 35,738 | |
| `VirtualList` | 41,978 | 26,884 | |
| `Feed` | 35,599 | 19,158 | |
| `Meter` | 16,786 | 5,437 | |
| `DisclosureTrigger` | 14,194 | 6,645 | |
| `Tabs` | 53,780 | 29,627 | 25,046 |
| `Stepper` | 53,780 | 21,255 | |
| `TagsInput` | 48,676 | 25,423 | 24,182 |
| `DataTable` | 170,975 | 155,643 | 16,132 |
| `DataGrid` | 191,717 | 176,407 | 16,132 |
| `Calendar` | 143,015 | 141,898 | |

`Calendar` stays whole. Its popup, the list of years and the choice of a time each bring the
popup code, so leaving out one of them saves almost nothing. Without all three it takes 72,000
to 100,000 bytes on its own, but a page that also has a dialog, a select and a popover saves
4,400 of them, for another way to choose a year and more public names in Vue. The choice of a
time fetched later would fill its columns while a person looks at them.

The marks send more modules through Terser, whose maps repeat every identifier of the code. A
name that stands in the code itself is now left out. All positions are the same, and every
package takes less room once it is installed:

| Package | JavaScript in bytes | Source maps in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: | ---: |
| Core | 609,489 → 608,449 | 467,768 → 435,421 | 1,487,091 → 1,453,704 | -2.25% |
| Chart | 451,708 → 451,417 | 365,613 → 350,712 | 977,065 → 961,873 | -1.55% |
| Tabular | 357,316 → 355,653 | 266,006 → 235,462 | 800,183 → 767,976 | -4.02% |
| Temporal | 160,662 → 160,599 | 132,189 → 116,498 | 447,480 → 431,726 | -3.52% |
| Virtual | 199,307 → 198,036 | 154,678 → 136,129 | 421,792 → 401,972 | -4.70% |
| Form | 91,157 → 91,165 | 66,696 → 64,649 | 195,734 → 193,695 | -1.04% |
| DOM | 1,326,343 → 1,327,721 | 1,086,528 → 961,348 | 3,187,544 → 3,065,098 | -3.84% |
| Terminal | 134,106 → 134,157 | 96,156 → 94,452 | 413,772 → 412,119 | -0.40% |
| Vue | 964,820 → 970,862 | 827,155 → 630,692 | 2,906,419 → 2,715,998 | -6.55% |
| Opus | 1,483,820 → 1,492,102 | 1,016,680 → 753,371 | 4,132,616 → 3,881,777 | -6.07% |

esbuild pays for the later files when it splits a bundle and a page imports from the root: it
loads at once whatever the fetched files share with that root. `Button` takes 46,449 bytes
there, after 12,796 with the tooltip of the charts alone, and `Dialog` 90,781. Neither changes
for an import from `@sectile/opus/button`, with 3,338 bytes, or `@sectile/opus/overlay`, with
60,049, and Vite, which Nuxt uses too, does not do this. A page of Vue that is bundled by
esbuild itself, split, and imported from the root is rare enough to accept it.

The consumer-bundle check now loads all modules of each package and fails when one keeps
anything. It also states what a component of a shared file must not bring, and that reordering
comes later. Some of its imports measured a whole family only because the parts came together.
They name the root of the family now.

## December 2026 a chart that loads what it draws

A page with one line chart of Opus loaded the code of all fifteen kinds, the renderers of
the DOM package that Opus never uses, and the tooltip and the motion whether the chart had
them or not. Each kind now has its own file in Chart, a controller and a DOM chart can be
composed from the features they need, the parts of Vue bring theirs, and each chart of Opus
names its painters. The tooltip and the motion between two states of the data are fetched
once the chart has appeared.

Bytes with gzip, without Vue, as the consumer-bundle check measures them with esbuild and
Vite:

| Import | Before | At once | Later |
| --- | ---: | ---: | ---: |
| `LineChart` of `@sectile/opus/chart` | 138,323 / 137,111 | 68,628 / 66,770 | 36,118 / 35,277 |
| `ComboChart`, the largest | 138,879 / 137,594 | 76,710 / 74,541 | 36,124 / 35,277 |
| `PieChart`, the smallest | 139,068 / 137,698 | 62,775 / 60,965 | 36,105 / 35,277 |
| Everything of `@sectile/opus` | 936,311 / 904,324 | 925,213 / 889,648 | 23,940 / 23,955 |
| A line chart of `@sectile/vue/chart` | 81,572 / 81,776 | 57,607 / 57,717 | |
| The same with `ChartSurface` | | 47,564 / 47,608 | |
| `createChartFlowController` | 50,827 / 51,046 | 27,351 / 27,438 | |

One file for each kind repeats what it imports, so the packages take more room once they are
installed, which no page loads:

| Package | JavaScript in bytes | Declarations in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: | ---: |
| Chart | 432,936 → 451,708 | 121,060 → 152,868 | 901,568 → 970,189 | 7.61% |
| DOM | 1,322,382 → 1,326,343 | 748,514 → 753,775 | 3,154,308 → 3,166,646 | 0.39% |
| Vue | 963,005 → 964,820 | 1,091,644 → 1,092,247 | 2,880,416 → 2,884,222 | 0.13% |
| Opus | 1,471,635 → 1,483,820 | 772,070 → 785,087 | 4,085,270 → 4,118,247 | 0.81% |

The ceilings of Chart move from 434,000 to 454,000 bytes of JavaScript, from 122,000 to
154,000 of declarations and from 350,000 to 368,000 of source maps. Smaller steps were
measured first: without the DOM renderers, the tooltip and pan and zoom alone the line chart
stays at 104,000 bytes, and with the kinds apart as well at 82,000. The rest was the raw
models and their patches, the guides of DOM and the motion.

esbuild has two habits that Vite does not share. When it splits a bundle
and a page imports anything from the root `@sectile/opus`, it also loads the modules behind
that root which the fetched tooltip uses: `Button` takes 12,796 bytes instead of 3,646. When
it does not split, everything above that comes later is part of the one file. An import from
`@sectile/opus/button` or `@sectile/opus/chart` avoids the first. The check measures the root
by what the import itself needs, so that it still compares the root with the subpath.

## December 2026 charts that look the same on the way and at rest

A frame on the way now says what a host needs to draw it like the chart at rest: where the
axes have the points of a line that ends before them, the values between which cells have
their colors, and which ticks leave. Declarations of Chart grow from 119,694 to 121,060
bytes and its JavaScript from 432,252 to 432,936. The ceiling of declarations had 306 bytes
left, less than these public members and `getChartFrameValueRange` take with their
documentation, and moves from 120,000 to 122,000 bytes. No bundle leaves its budget.

## December 2026 one rule for what differs between components

Controls of the same kind told a refusal, drew a frame, took their width and named their
props in different ways. Each of these has one owner now: the line of a refused field and
its two looks are style rules of Opus, the button that holds a value and its label are a
module of Vue, and the highlighted item has the same three members in every collection.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 608,441 → 609,141 | 1,483,757 → 1,486,151 | 0.16% |
| DOM | 1,317,979 → 1,319,995 | 3,165,006 → 3,169,771 | 0.15% |
| Vue | 945,769 → 957,286 | 2,858,980 → 2,893,683 | 1.21% |
| Opus | 1,417,923 → 1,420,305 | 3,916,960 → 3,927,244 | 0.26% |

Vue grows because an application can hold the highlight of nine more controls. No bundle
leaves its budget; `@sectile/vue/listbox` grows most, by 563 bytes or 2.7% with gzip. The
absolute ceiling of Core's declarations moves from 393,000 to 396,000 bytes for a measured
393,170.

## December 2026 findings that needed no new owner

The last findings of the review of Core were repaired where they stood. Core loses two
structures that no package used, `./index-span` and `./metric-index`, with the 27 KB of
JavaScript that they and doubled checks took. Tabular grows for a column that stays before all others, for the
partitions of the columns that DOM and Opus built again before, for one row that is opened by
its ID, and for the checks of what a source or an owner gives.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 634,348 → 607,468 | 1,511,467 → 1,465,033 | -3.07% |
| Temporal | 160,634 → 160,662 | 439,905 → 439,917 | 0.00% |
| Tabular | 345,536 → 357,316 | 769,248 → 793,818 | 3.19% |
| Chart | 352,891 → 353,525 | 723,737 → 724,873 | 0.16% |
| Virtual | 196,672 → 199,307 | 410,693 → 416,173 | 1.33% |
| Form | 90,299 → 91,157 | 189,543 → 191,090 | 0.82% |
| DOM | 1,298,309 → 1,303,740 | 3,097,601 → 3,110,086 | 0.40% |
| Terminal | 134,286 → 134,106 | 399,249 → 399,032 | -0.05% |
| Vue | 940,429 → 944,219 | 2,822,273 → 2,832,226 | 0.35% |
| Opus | 1,438,448 → 1,439,794 | 3,163,917 → 3,167,052 | 0.10% |

Together the ten packages take 558 bytes of JavaScript less. The absolute ceiling of
JavaScript goes down from 636,000 to 612,000 bytes for Core, and up from 347,000 to 360,000
for Tabular and from 198,000 to 201,000 for Virtual. Those of declarations go from 390,000 to
393,000 bytes for Core, from 168,000 to 172,000 for Tabular and from 62,000 to 63,000 for
Virtual, and that of source maps from 260,000 to 268,000 bytes for Tabular.

Three fixtures leave their bundle budget. `applyDataTableEvent` alone goes from 76,234 to
84,409 bytes, 20,633 to 22,572 with gzip, and a page with `createDataTable` from 130,282 to
138,749 bytes: the value that an edited cell takes is worked out for a table as for a grid,
one column can stay before all others, a page move that loads knows the page it lands on, and one row is
opened by its ID. The solver of `@sectile/core/anchored-layout` goes from 5,922
to 6,590 bytes for the room at the place of a popup, and `createRect` of
`@sectile/core/geometry` from 1,285 to 1,389 bytes for the refusal of a value that is no object.

## December 2026 dates, tables, charts, virtual lists and forms

DOM, Terminal and Vue each had fields, calendars and pickers of their own beside the rules
of Temporal, one for every kind of date. Temporal has the controllers now: one for a field
with parts, one for a range of them, and one for a picker, of which a calendar is the part
without a popup. The hosts translate their input for them. The other packages took the
corrections of the same review where they stood.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 633,341 → 634,348 | 1,507,930 → 1,511,467 | 0.23% |
| Temporal | 153,609 → 160,634 | 348,369 → 439,905 | 26.28% |
| Tabular | 340,031 → 345,536 | 756,759 → 769,248 | 1.65% |
| Chart | 338,923 → 352,891 | 691,925 → 723,737 | 4.60% |
| Virtual | 191,841 → 196,672 | 400,477 → 410,693 | 2.55% |
| Form | 89,394 → 90,299 | 187,117 → 189,543 | 1.30% |
| DOM | 1,378,494 → 1,298,309 | 3,191,467 → 3,097,601 | -2.94% |
| Terminal | 170,015 → 134,286 | 453,658 → 399,249 | -11.99% |
| Vue | 976,582 → 940,429 | 2,898,791 → 2,822,273 | -2.64% |
| Opus | 1,431,614 → 1,438,448 | 3,925,143 → 3,941,170 | 0.41% |

The ten packages shrink by 111,992 bytes of JavaScript together. Most of what Temporal
grows by is declarations, 75,732 to 147,034 bytes: the contracts that DOM and Terminal
declared before. The absolute ceilings of JavaScript move from 634,000 to 636,000 bytes
for Core, from 154,000 to 162,000 for Temporal, from 341,000 to 347,000 for Tabular, from
339,500 to 354,500 for Chart, from 192,000 to 198,000 for Virtual, and from 81,080 to
82,800 for the part of Form without files and uploads. Those of declarations move from
76,500 to 149,000 bytes for Temporal, from 164,500 to 168,000 for Tabular and from 60,000
to 62,000 for Virtual.

A page with one control of the family leaves its bundle budget, because it carries the
shared controllers whole:

| Page, bundled by esbuild | Bytes | With gzip |
| --- | ---: | ---: |
| Vue, date field | 57,692 → 68,418 | 18,419 → 23,077 |
| Vue, calendar | 54,165 → 66,717 | 18,022 → 23,367 |
| Vue, date picker | 213,180 → 227,020 | 66,927 → 74,091 |
| Vue, date-time picker | 261,729 → 252,694 | 80,184 → 82,752 |
| DOM, date picker | 152,361 → 171,272 | 46,422 → 54,625 |
| Vue, date and date-time picker together | 369,232 → 342,836 | 113,774 → 111,655 |
| Vue, all six fields | 127,444 → 108,063 | 36,511 → 35,342 |
| Vue, all ten pickers | 427,626 → 379,001 | 126,988 → 122,015 |

From the second picker on, a page of Vue is no larger than before. The fixtures of the
three range fields of Vue take only the input for the end, which goes from 1,200 to
between 83,000 and 101,000 bytes: the parts of a field are made together now, and no page
has one of them without the others. A field without a format no longer carries the check
of formats and the JSON snapshot of Core, which keeps 4,500 bytes out of every page of
this family.

## December 2026 text

DOM and Terminal each had a controller for the text of a field, with a vocabulary of
input of its own beside the events of Core, and Vue made another one whenever its owner
changed the text. Core has one controller for a text and its owner now, and a text field,
a combobox and the fields of a date speak in the text events of Core.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 633,388 → 633,341 | 1,507,163 → 1,507,930 | 0.05% |
| DOM | 1,381,435 → 1,378,494 | 3,195,409 → 3,191,467 | -0.12% |
| Terminal | 177,630 → 170,015 | 468,105 → 453,658 | -3.09% |
| Vue | 980,510 → 976,582 | 2,901,705 → 2,898,791 | -0.10% |

The four packages shrink by 14,531 bytes of JavaScript together, and so do the bundles of
the whole of DOM, Terminal, Vue and Opus.

A page with nothing but one text field pays for the owner that every other control shares.
The fixture of the DOM text leaves its bundle budget with 9,637 to 14,790 bytes, 3,392 to
5,209 compressed, and those of the text, search, password, email, URL and telephone fields
of Vue and Opus grow by about 3,600 bytes, 2,000 compressed. Most of it is
`owned-controller`, which a page with any second control has already: a page with a
combobox shrinks from 136,433 to 134,055 bytes in DOM and from 168,186 to 166,001 in Vue,
and one with a number field from 59,065 to 57,064.

## December 2026 transfer

A transfer asked with one rule whether a move does something and moved by another, so a
button could stay enabled and do nothing. DOM kept what is chosen, current and disabled
beside Core, and Vue made another controller for each list of nodes. Core has one
controller for both lists now, and one plan for the question and for the move. DOM
translates the input and shows the rows, and Vue forwards its props. The types carry the
records of the caller.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 631,208 → 633,388 | 1,496,473 → 1,507,163 | 0.71% |
| DOM | 1,398,601 → 1,381,435 | 3,224,435 → 3,195,409 | -0.90% |
| Vue | 983,761 → 980,510 | 2,906,202 → 2,901,705 | -0.15% |

The three packages shrink by 18,237 bytes of JavaScript together. The absolute ceiling of
the Core payload moves from 1,500,000 to 1,515,000 bytes for a measured 1,507,163: the
controller, its types and what they promise.

A page with nothing but one transfer of DOM shrinks from 69,539 to 65,156 bytes. The
fixture that takes only its connection leaves its bundle budget: 11,839 to 11,774 bytes,
and 4,255 to 4,538 compressed. The connection shares the modules of the other lists for
keys, presses, focus and attributes now, and these repeat less than the code of its own
that they replace.

## December 2026 reorder

A pointer, a key and a call moved an item by different rules. DOM and Terminal each
worked out the place that a key names, a key moved one item of a selection, and a drop
before an item that moved along was refused. Core has one move of several items for all of
them and names the next place for a key. DOM and Terminal translate the input, and Vue
forwards its props. The types of a tree carry the records of the caller.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 630,822 → 631,208 | 1,490,740 → 1,496,473 | 0.38% |
| DOM | 1,401,862 → 1,398,601 | 3,221,234 → 3,224,435 | 0.10% |
| Terminal | 179,560 → 177,630 | 471,313 → 468,105 | -0.68% |
| Vue | 983,737 → 983,761 | 2,905,657 → 2,906,202 | 0.02% |

The four packages shrink by 4,781 bytes of JavaScript together. The absolute ceiling of
the Core declarations moves from 380,000 to 390,000 bytes for a measured 381,228: the
steps, the record types and what they promise. No bundle leaves its budget.

## December 2026 combobox

A combobox held a value only as long as its candidates did, so results that arrived for
another text took the value away, and a stored value showed an empty field. It searched
for the label that a choice had just written into the field. DOM, Terminal and Vue each
kept a part of the answer: which candidates match, which one is current, and what an
owner has refused. Core has one controller for it now. It keeps the value and what is
searched apart from the text and from the candidates. DOM and Terminal translate the
input, and Vue forwards its props.

A composition can bring its own range now, so an owner that refuses, shortens or answers
late no longer moves the place where an input method writes.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 620,688 → 630,822 | 1,462,105 → 1,490,740 | 1.96% |
| DOM | 1,408,277 → 1,401,862 | 3,232,009 → 3,221,234 | -0.33% |
| Terminal | 185,543 → 179,560 | 482,623 → 471,313 | -2.34% |
| Vue | 986,524 → 983,737 | 2,909,707 → 2,905,657 | -0.14% |

The four packages shrink by 5,051 bytes of JavaScript together. The absolute ceilings
of Core move: the declarations from 370,000 to 380,000 bytes for a measured 376,848, the
payload from 1,470,000 to 1,500,000 bytes, and the JavaScript from 623,000 to 634,000
bytes.

A page with nothing but one combobox of DOM leaves its bundle budget. It grows from
130,468 to 136,327 bytes, or from 39,404 to 42,282 with gzip. Of that, 3,541 bytes are
the controller that keeps a value with its owner, which every other control carries
already. A page with a combobox, a select, a listbox and a text field grows by 3,346
bytes, from 176,644 to 179,990, and everything that Vue exports by 393 bytes. The rest is
the query, the value without a candidate, and the check that only a matching candidate
of an open list is taken, which no host decides any more. The measured sizes become the
baseline.

## December 2026 popups and controls with one value

DOM and Terminal each decided for themselves when a popup moves the focus, and did
so when a change was asked for, also when its owner then refused it. A popup that
was disabled while it was open could not be closed, a tooltip held back a press
outside from the popup below it, and Vue brought a checkbox back to its owner's value
by its own rule. Core has one controller for dialogs, popovers, drawers, tooltips,
disclosures, checkboxes, switches and toggle buttons now, and one rule that names the
layer which a dismissal closes. DOM and Terminal translate the input and move the
focus, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 613,865 → 620,688 | 1,437,147 → 1,462,105 | 1.74% |
| DOM | 1,417,772 → 1,408,277 | 3,249,585 → 3,232,009 | -0.54% |
| Terminal | 190,694 → 185,543 | 492,755 → 482,623 | -2.06% |
| Vue | 989,537 → 986,524 | 2,912,935 → 2,909,707 | -0.11% |

The four packages shrink by 10,836 bytes of JavaScript together. The absolute
ceilings of Core move: the declarations from 356,000 to 370,000 bytes for a measured
367,182, the payload from 1,444,000 to 1,470,000 bytes, and the JavaScript from
616,000 to 623,000 bytes.

A page with nothing but one popup leaves its bundle budget:

| Page | Bytes | With gzip |
| --- | ---: | ---: |
| Dialog of DOM | 70,174 → 74,760 | 20,977 → 22,699 |
| Tooltip of DOM | 96,840 → 101,904 | 29,791 → 31,660 |
| Popover of DOM | 103,948 → 109,011 | 32,050 → 33,888 |
| Dialog of Vue | 106,451 → 111,039 | 32,573 → 34,280 |

It now carries the controller that keeps a value with its owner (3,785 bytes), which
every other control carries already. A page with a dialog, a select and a menu button
grows by 792 bytes, from 179,070 to 179,862, and everything that Vue exports shrinks
by 3,534 bytes. A smaller path for a popup alone would be a second set of the same
rules, so the measured sizes become the baseline.

## December 2026 menus

A menu bar that ran an item closed itself, although it is a part of the page, and
each host brought it back in its own way and lost the current item. A submenu could
be open without a way to it, and another item in the list made a new menu in Vue.
Core has one controller for every menu now. It knows the menus that are always open,
keeps the current item and the open submenus through other items, and runs an item
of a menu that its owner holds open only when it may. DOM and Terminal translate
the input, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 607,945 → 613,865 | 1,417,769 → 1,437,147 | 1.37% |
| DOM | 1,419,469 → 1,417,772 | 3,241,554 → 3,249,585 | 0.25% |
| Terminal | 193,308 → 190,694 | 496,962 → 492,755 | -0.85% |
| Vue | 989,966 → 989,537 | 2,914,231 → 2,912,935 | -0.04% |

The four packages grow by 1,180 bytes of JavaScript together. The absolute ceilings
of Core move: the declarations from 347,500 to 356,000 bytes for a measured 353,681,
the payload from 1,424,500 to 1,444,000 bytes, and the JavaScript from 610,000 to
616,000 bytes.

A page with nothing but a menu leaves its bundle budget:

| Page with one control | Bytes | With gzip |
| --- | ---: | ---: |
| Menu bar of DOM | 84,856 → 92,644 | 27,443 → 30,795 |
| Context menu of DOM | 133,373 → 141,308 | 41,660 → 44,792 |
| Menu bar of Vue | 107,299 → 113,864 | 34,818 → 37,778 |
| Menu button of Vue | 179,940 → 187,544 | 56,732 → 59,977 |

It now carries the controller that keeps a value with its owner (3,309 bytes), which
every other control carries already, and the rules of a menu that Core did not have:
how an open submenu follows other items, and which place a request to open means once
its owner answers. A page with a menu bar, a list box and a select grows by half as
much, from 172,082 to 176,199 bytes, and everything that Vue exports by 2,067 bytes.
A smaller path for a menu alone would be a second set of the same rules, so the
measured sizes become the baseline.

## December 2026 order of changes, typed names and toasts

A callback that sent another event could lose what the first one still had to tell,
and each host had its own order for the same change. Core tells every change once,
in one order, and to every host. A name was searched by three sets of rules, which
lost the typed text with each render and did not find `É` by `e`. Core has one
search for all lists, trees and menus. Toasts and timers dropped commands and time
when an owner answered late or a host stood still, and one controller in Core keeps
both now. DOM and Terminal translate the input, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 595,193 → 607,945 | 1,376,956 → 1,417,769 | 2.96% |
| DOM | 1,434,226 → 1,419,469 | 3,266,437 → 3,241,554 | -0.76% |
| Terminal | 198,527 → 193,308 | 507,049 → 496,962 | -1.99% |
| Vue | 993,311 → 989,966 | 2,913,417 → 2,914,231 | 0.03% |

The four packages lose 10,569 bytes of JavaScript together. The absolute ceilings of
Core move: the declarations from 330,500 to 347,500 bytes for a measured 345,149,
the payload from 1,383,500 to 1,424,500 bytes, and the JavaScript from 597,000 to
610,000 bytes. The declarations are the contracts of the controllers and their
documentation, which no bundle carries.

A page with a single control leaves its bundle budget, because it now carries parts
that all controls share:

| Page with one control of Vue | Bytes | With gzip |
| --- | ---: | ---: |
| List box | 54,353 → 60,656 | 17,504 → 20,527 |
| Select | 166,889 → 174,517 | 52,053 → 55,322 |
| Menu bar | 99,355 → 107,299 | 31,499 → 34,818 |
| Checkbox tree | 71,881 → 81,483 | 22,759 → 26,791 |
| Toast | 35,022 → 40,019 | 11,391 → 14,079 |
| Text field | 37,485 → 39,162 | 11,651 → 12,302 |

The search by name brings most of these bytes in the first four rows: the letters
that a mark is forgiven for, the keys that make a Hangul syllable, and the search
itself. It is code rather than the collation of the browser, because browsers
answer differently and a server has to agree with all of them. A toast carries the
controller that keeps a value with its owner, which every other control carries
already. An application with a second control pays for both once: everything that
Vue exports shrinks from 955,110 to 946,065 bytes, and grows by 1,092 with gzip. A
smaller path for one control would be a second set of the same rules, so the
measured sizes become the baseline.

## December 2026 codes and colors

A code in several cells could have empty cells in its middle, and a color was
rebuilt from its bytes after each step. A hue was lost over a gray, small steps
drifted, and Vue made a new control for each changed prop, which ended a drag.
Core has one controller for each of them now. It keeps a code as one text and a
color with the exact numbers of the model that a person edited last. DOM and
Terminal translate the input, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 593,695 → 595,193 | 1,366,747 → 1,376,956 | 0.75% |
| DOM | 1,434,838 → 1,434,226 | 3,254,631 → 3,266,437 | 0.36% |
| Terminal | 202,453 → 198,527 | 514,595 → 507,049 | -1.47% |
| Vue | 1,006,958 → 993,311 | 2,937,393 → 2,913,417 | -0.82% |

The four packages lose 16,687 bytes of JavaScript together, and no fixture leaves
its bundle budget. The declarations of Core exceed the five-percent-plus-32-byte
allowance over the last recorded baseline, which predates the number and the
quantity field, so the measured artifact becomes the new baseline. The absolute
ceilings of Core move: the declarations from 324,500 to 330,500 bytes for a
measured 328,166, the payload from 1,373,000 to 1,383,500 bytes, and the
JavaScript from 595,000 to 597,000 bytes.

## December 2026 number and quantity fields

A number field and a quantity field took a change of their owner by making a new
control in Vue, and lost what someone typed. A quantity rebuilt its value from the
text that shows, so a typed number could come back as another one, and a form
read the number of the unit that shows without its unit. Core has one controller
for each of them now and one place for the rules of a typed number: how it is
read, checked, stepped, rounded and carried over into another unit or format. The
calculator evaluates without recursion. DOM and Terminal translate the input, and
Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 582,533 → 593,695 | 1,330,833 → 1,366,747 | 2.70% |
| DOM | 1,439,816 → 1,434,838 | 3,252,615 → 3,254,631 | 0.06% |
| Terminal | 209,552 → 202,453 | 526,090 → 514,595 | -2.18% |
| Vue | 1,009,265 → 1,006,958 | 2,939,671 → 2,937,393 | -0.08% |

The four packages lose 3,222 bytes of JavaScript together. The absolute ceilings
of Core move: the declarations from 311,000 to 324,500 bytes for a measured
322,371, the payload from 1,337,000 to 1,373,000 bytes, and the JavaScript from
584,000 to 595,000 bytes. The declarations are the contracts of the controllers
and their documentation, which no bundle carries.

One fixture leaves its bundle budget: a page with nothing but the Vue number field
grows from 50,907 to 55,744 bytes, or from 16,103 to 18,053 with gzip. It now
carries the controller of Core that keeps a value with its owner (2,952 bytes) and
the Vue part that gives it the props (2,155 bytes), which every other control of
Sectile carries already, so an application with a second control pays them once.
Without them a new format, bound or label made a new control and dropped the typed
text. A smaller path for the number field alone would be a second set of the same
rules, so the measured size becomes the baseline.

## December 2026 sliders, splitters and spin buttons

A slider, a slider with several thumbs, a window splitter and a spin button threw
an error when their owner changed the bounds, and each host found the value next
to a pointer by its own rule. Core has one controller for each of them now. It
puts a value that the new range does not hold at the nearest one, tells its owner
of that, and reads a page as a number of steps. DOM and Terminal translate the
input, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 582,669 → 582,533 | 1,320,544 → 1,330,833 | 0.78% |
| DOM | 1,447,074 → 1,439,816 | 3,254,658 → 3,252,615 | -0.06% |
| Terminal | 220,790 → 209,552 | 544,722 → 526,090 | -3.42% |
| Vue | 1,018,715 → 1,009,265 | 2,956,495 → 2,939,671 | -0.57% |

The four packages lose 28,082 bytes of JavaScript together, and no fixture leaves
its bundle budget. The declarations of Core exceed the five-percent-plus-32-byte
allowance over the last recorded baseline, which predates the carousel, the tags
input and the editable, so the measured artifact becomes the new baseline. Their
absolute ceiling moves from 302,000 to 311,000 bytes for a measured 308,850, and
that of the payload from 1,327,000 to 1,337,000 bytes.

## December 2026 carousels, tags inputs and editables

A carousel, a tags input and an editable had no step for a change that comes
from their owner either. A carousel started its time again with every render, and
its pause was lost with a new connection. A tags input refused a shorter list,
and an editable lost the text of an open edit. Core has one controller for each
of them now, and decides when a slide turns. DOM and Terminal give it a clock,
translate the input and run the commands.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 570,287 → 582,669 | 1,286,905 → 1,320,544 | 2.61% |
| DOM | 1,447,910 → 1,447,074 | 3,244,869 → 3,254,658 | 0.30% |
| Terminal | 226,330 → 220,790 | 554,765 → 544,722 | -1.81% |
| Vue | 1,024,980 → 1,018,715 | 2,966,958 → 2,956,495 | -0.35% |

The four packages lose 259 bytes of JavaScript together. No fixture leaves its
bundle budget. The absolute ceilings of Core move: the declarations from 291,000
to 302,000 bytes for a measured 299,878, the payload from 1,292,000 to 1,327,000
bytes, and the JavaScript from 571,500 to 584,000 bytes. The declarations are the
contracts of the controllers and their documentation, which no bundle carries.

## December 2026 trees, grids and feeds

A tree, a grid, a tree grid and a feed had no step for a change that comes from
their owner, so each host repaired the cursor, the edit and a hidden row by its
own rule. Core has one controller for each of them now. It takes the values and
the items of an owner in one step, places a cursor whose row or cell is gone and
ends an edit that is left. DOM and Terminal translate the input and run the
commands, and Vue forwards its props.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 540,475 → 570,287 | 1,192,981 → 1,286,905 | 7.87% |
| DOM | 1,457,473 → 1,447,910 | 3,236,875 → 3,244,869 | 0.25% |
| Terminal | 240,957 → 226,330 | 579,742 → 554,765 | -4.31% |
| Vue | 1,040,171 → 1,024,980 | 2,974,314 → 2,966,958 | -0.25% |

The four packages lose 9,569 bytes of JavaScript together, and the installed Vue
closure grows by 0.39%. Core exceeds the five-percent-plus-32-byte allowance for
its payload, its JavaScript (5.5%), its declarations (15.5%) and its source maps
(6.3%). The hosts give up 39,381 bytes of JavaScript for the 29,812 that Core
gains. The 38,856 bytes of declarations are the contracts of the controllers and
their documentation, which no bundle carries. The ceilings move with it:
declarations from 251,000 to 291,000 bytes for a measured 289,050, the payload
from 1,200,000 to 1,292,000 bytes, and the JavaScript from 541,500 to 571,500
bytes.

Named bundles that exceed the five-percent-plus-16-byte budget take the measured
values, in gzip bytes under esbuild:

| Fixture | Previous → new | What it pays for |
| --- | ---: | --- |
| `dom:./checkbox-tree` | 14,049 → 18,506 | the module that every composite control shares, and the controller with its owner step |
| `vue:./checkbox-tree` | 17,991 → 22,527 | the same |
| `terminal:.` as a namespace | 90,053 → 95,310 | the Core controllers, while the package itself loses 14,627 bytes |

A checkbox tree on its own carries the whole shared module, which a page with a
grid, a feed or another tree carries once: the whole Vue namespace grows by 2.0%
and the whole DOM namespace by 3.9%.

## December 2026 choice controls

Lists, radios, tabs, toggles, checkboxes, sections, tools and the popups that
choose decided their rules in Core, in each host and in Vue, and the answers
differed. Core has one controller for them now, and DOM, Terminal and Vue read
their keys and run its commands.

| Package | JavaScript in bytes | Payload in bytes | Growth |
| --- | ---: | ---: | ---: |
| Core | 512,414 → 540,475 | 1,114,537 → 1,192,981 | 7.04% |
| DOM | 1,472,710 → 1,457,473 | 3,255,444 → 3,236,875 | -0.57% |
| Terminal | 259,541 → 240,957 | 610,116 → 579,742 | -4.98% |
| Vue | 1,047,334 → 1,040,171 | 2,977,331 → 2,974,314 | -0.10% |

The four packages lose 12,923 bytes of JavaScript together, and the installed Vue
closure grows by 0.23%. Core exceeds the five-percent-plus-32-byte allowance for
its payload, its JavaScript (5.5%), its declarations (14.0%) and its source maps
(5.1%). The hosts give up 40,984 bytes of JavaScript for the 28,061 that Core
gains. The 30,711 bytes of declarations are the contracts of the controllers and
their documentation, which no bundle carries. The ceilings move with it: declarations from 220,000 to 251,000 bytes
for a measured 250,194, the payload from 1,140,000 to 1,200,000 bytes, and the
JavaScript from 513,500 to 541,500 bytes.

Named bundles that exceed the five-percent-plus-16-byte budget take the measured
values, in gzip bytes under esbuild:

| Named fixture | Previous → new | What it pays for |
| --- | ---: | --- |
| `vue:./listbox` | 14,405 → 16,732 | a value whose item has not arrived, disabled items in the machine, the focus rule |
| `vue:./cascade-select` | 51,508 → 54,147 | the same, and columns that stay open when the items change |
| `dom:./cascade-select` | 34,194 → 36,600 | read-only columns, one way into an open popup, the focus rule |
| `core:./transfer` | 8,659 → 9,309 | the rule by which an owner changes a choice |
| `dom:./listbox` | 2,770 → 2,939 | its share of the module for controls with one tab stop |
| `terminal:./listbox` | 720 → 809 | the same for a terminal |

A page that uses several choice controls carries the shared part once: the whole
Vue namespace grows by 2.0% and the whole DOM namespace by 2.3%.

## December 2026 loaded content, pages and number formats

A list that is read page by page, a value that is read from a source and the
numbers of a field in a locale each have one rule now, in Core, which a list, a
table and its export share. The install baseline was last recorded at
`514d52460`. These payloads have grown since, partly from committed work on
menus, toasts, reordering, forms and tables:

| Package | Previous → new payload in bytes | Growth |
| --- | ---: | ---: |
| Core | 1,052,681 → 1,114,537 | 5.88% |
| Tabular | 715,745 → 756,759 | 5.73% |
| DOM | 3,071,092 → 3,255,444 | 6.00% |
| Vue | 2,892,974 → 2,977,331 | 2.92% |
| Opus | 3,080,213 → 3,142,568 | 2.02% |

Core, Tabular and DOM exceed the five-percent-plus-32-byte payload allowance.
The installed Vue closure grows by 1.4% and the Opus closure by 0.8%. No
dependency is added.

- Core gains `page-source` (9,820 JavaScript bytes), `number-field-format`
  (6,380) and `data-source` (2,207). Their declarations are 12,605 bytes, most
  of it the documentation of what an answer may leave out. The declaration
  ceiling moves from 203,000 to 220,000 bytes for a measured 219,483.
- Tabular gives up its own rule for pages and cursors for the one of Core. Its
  declaration ceiling moves from 157,000 to 164,500 bytes for a measured 163,754.
- DOM gains the connections for a source and a paged source, for loaded content,
  for cut-off text, for the scrolling of a drag and for a formatted number.

Named bundles that exceed the five-percent-plus-16-byte budget take the measured
values, in gzip bytes under esbuild:

| Named fixture | Previous → new | What it pays for |
| --- | ---: | --- |
| `tabular:./data-table` | 16,941 → 20,179 | Core's rules for pages, instead of a cursor map that refused or lost pages |
| `dom:./number-field` | 10,263 → 11,604 | a text at rest that differs from the one that is edited and submitted |
| `vue:./number-field` | 14,400 → 15,877 | the same |
| `dom:./tel-field` | 3,344 → 3,857 | the submitted value beside a formatted text |
| `dom:./reorder` | 17,549 → 19,088 | scrolling at the edges during a drag |
| `vue:./reorder` | 22,313 → 23,888 | the same |

A number field without a format and a list without an edge to scroll carry these
bytes too. Loading them on demand would delay the first focus or the first drag,
and a separate entry would leave the choice between two number fields to the
application.

## December 2026 scrolling calendar

A day calendar can show its months in one list that scrolls. Temporal's package
JavaScript ceiling moves from 149,750 to 152,000 bytes; the candidate contains
151,175 bytes under Node 24.22.1. The additional bytes are in `calendar.js`: the
weeks of one month, and the list of months that finds the position of a month
without measuring it. Terminal can use both, so they do not belong in DOM. The
new ceiling leaves 825 bytes of headroom. The declaration ceiling moves from
72,000 to 74,000 bytes for a measured 73,169: the options, sizes and methods of
the list with their documentation.

The install baseline was last recorded at `e49d9bc0b`. These payloads have grown
since, partly from picker and overlay work before this change:

| Package | Previous → new payload in bytes | Growth |
| --- | ---: | ---: |
| Temporal | 324,350 → 341,218 | 5.20% |
| DOM | 2,983,687 → 3,071,092 | 2.93% |
| Vue | 2,795,502 → 2,892,974 | 3.49% |
| Opus | 3,002,250 → 3,080,213 | 2.60% |

Temporal exceeds the five-percent-plus-32-byte payload allowance and its
source-map allowance (5.8%), and DOM its declaration allowance (5.3%). The
installed Vue closure grows by 0.8% and the Opus closure by 0.5%. No dependency
is added, and `@sectile/virtual` stays optional.

An application that imports `Calendar` or `DateField` from Opus receives about
2.4 KB more gzip JavaScript for the DOM, Vue and Opus parts of the list, also
when it does not scroll. Loading them on demand would delay the first months of
a calendar that opens, so the parts stay in the bundle while they cost less than
6 KB gzip.

Only the bundles of the calendar entries exceed their budgets, and only those
eight results take the measured values. None gains a dependency, and the list
stays out of `createCalendar` and `CalendarRoot`. The growth covers all work since
the last recording, for Opus also the page turn and the calendar sheet.

| Named fixture, gzip under esbuild | Previous → new build in bytes |
| --- | ---: |
| `dom:./temporal/calendar` | 7,349 → 7,774 |
| `vue:./temporal/calendar` | 15,591 → 16,469 |
| `opus:./temporal` | 127,412 → 133,864 |

The year and month choice then took the same list. Months above their weeks,
years above their months and pages of years are one list of periods with rows,
so Temporal owns it and how far it reaches, and DOM and Vue have one part each
that scrolls any of them. Temporal's JavaScript ceiling moves from 152,000 to
154,000 bytes for a measured 153,168, and its declaration ceiling from 74,000 to
76,500 for a measured 75,580: the lists of years and of year pages with their
options. The lists cost an application about 3.7 KB gzip in `Calendar` and in
`DateField`, up from 2.4 KB and below the 6 KB named above. The two `DateField`
results exceed the budget of their older recording and take the measured values:
97,785 → 103,759 bytes gzip under esbuild and 95,372 → 101,216 under Vite. Most
of that growth is from the earlier work named above. No dependency is added.

The date fields then took `paging` as well. A list finds the row of a date, so a
low list keeps the selected day in view, and Opus gives the list the height a
sheet leaves. `DateField` grows by 234 bytes, from 103,759 to 103,993 gzip under
esbuild, and Temporal to 153,362 JavaScript and 75,732 declaration bytes. Both
stay within the budgets and ceilings above, which do not move.

The sheet of a date-time field then showed its calendar or one time at a time. The
popup of these fields has its own module, which a field without a time does not
load, so `DateField` goes from 103,993 to 103,950 bytes. Temporal and DOM do not
change.

## December 2026 carousel swipe

Core's package JavaScript ceiling moves from 473,000 to 474,000 bytes. The
candidate contains 473,891 JavaScript bytes under Node 24.22.1, 940 more than
the 472,951 bytes recorded below; Core has no other change since. All of them
are in `carousel.js`, which grows from 2,824 to 3,764 bytes for
`resolveCarouselSwipe` and `resolveCarouselSwipeEnd`: the axis lock, drag cap,
boundary resistance, direction and commit threshold of a swipe. Opus's
lightbox replayed these rules itself; in Core they serve any carousel host. The
new ceiling leaves 109 bytes of headroom.

## December 2026 Opus owner events

Core's package JavaScript ceiling moves from 471,500 to 473,000 bytes. Before
these changes Core contained 470,351 JavaScript bytes, measured at
`07a37953e^`. The candidate contains 472,951 bytes under Node 24.22.1. All
2,600 additional bytes are in four modules: `pin-input.js` grows from 2,962 to
4,014 bytes for pasted codes, `transfer.js` from 11,353 to 12,102 bytes for
moving every movable item, `tags-input.js` from 3,591 to 4,294 bytes for
adding a list of tags, and the tree-select composite by 96 bytes for opening
on a typed query. Opus replayed each of these rules itself; keeping them in
Core lets DOM, Vue, and Terminal share them. The new ceiling leaves 49 bytes of
headroom.

## December 2026 source file names

The source file naming rule in `naming.md` lengthens internal file names, and
every relative import specifier in `dist` that names a renamed file grows with
it. Bundlers drop these specifiers, so all consumer bundles keep their
recorded sizes; only the installed JavaScript grows.

Chart's package JavaScript ceiling moves from 320,000 to 320,500 bytes. Chart
contained 319,957 JavaScript bytes at `f598ab043`, 43 bytes below the ceiling.
After its 13 renames it contains 320,417 bytes under Node 24.22.1. All 460
additional bytes are longer specifiers. The new ceiling leaves 83 bytes of
headroom.

## December 2026 native top layer and horizontal menu arrows

Core's package JavaScript ceiling moves from 471,000 to 471,500 bytes. Before
this change Core contained 470,922 JavaScript bytes, measured at `b56dc4352`,
78 bytes below the ceiling. The candidate contains 471,428 bytes under Node
24.22.1. All 506 additional bytes are in the menu modules:
`internal/composites/menu.js` grows from 5,966 to 6,418 bytes and `menu.js`
from 601 to 655 bytes. Both hold `resolveMenuHorizontalArrow`, which decides
whether a horizontal arrow moves between roots or opens or closes a submenu.
Keeping that decision in DOM and Terminal would duplicate a portable rule in
two hosts. The new ceiling leaves 72 bytes of headroom.

The DOM install baseline was last recorded at `1d2ad8968`. The DOM payload has
since grown from 2,365,937 to 2,533,877 bytes (+7.10%). This exceeds the
five-percent-plus-32-byte payload allowance. Declarations grew 11.15% and
runtime JavaScript 5.64%, which also exceeds their category allowances. Most
of this growth landed before `b56dc4352` in the accessibility, reorder and
chart work, and no install baseline was recorded for it. Measured against
`b56dc4352`, the top-layer, find-in-page, draft-settlement and menu work adds
12,382 JavaScript bytes (+1.07%), 5,178 declaration bytes (+1.19%) and 9,337
source-map bytes. The main contributors are the layer manager (+2,809), the
position engine's top-layer handling (+1,965), the injected top-layer painter
(+1,303), visibility and find-in-page reveal (+1,037), accordion (+1,077) and
regions (+812). The painter is loaded only through `connectLayerHost`, so
popups without a layer host do not bundle it. Before that split the painter
added 210 gzip bytes to `createPopover` and 213 to `createDialog`. The install
baseline records the measured packages. The chart entry's previous
`unpackedBytes` value did not match the sum of its categories, which the
re-recording corrects.

All 1,022 consumer bundles stay within their existing budgets, so their
baseline is unchanged. The largest affected named fixture,
`dom:./popover:named`, grows from 23,552 to 24,451 gzip bytes under esbuild.
The `dom:./presence` named fixture keeps measuring `createPresence`, because
the subpath now also exports `applyHiddenValue` and `connectFoundReveal`.

## December 2026 popup anchor changes

An open Popover or Tooltip keeps one committed placement while the replacement
connection measures its new anchor. The previous connection releases its
listeners and observers immediately. Synchronous positioning on each prop
change would measure each intermediate anchor. Retaining the projection keeps
the existing frame coalescing and lets Vue report only the applied anchor.

The bundle comparison uses the package artifacts from `50a30a663` and the new
build under the same esbuild and Vite checks. Sharing the connection's input
capture reduced the added JavaScript in the named DOM date-range fixture from
573 to 148 raw bytes under esbuild. The remaining increase comes from retaining
the prior projection, releasing it at commit, and forwarding the one-shot
anchor notification. Both bundlers retain the same external dependencies.

Only metrics that exceed their existing ceilings take the measured replacement
values. This updates eight raw, thirteen gzip, and sixteen Brotli measurements
across 26 results. The five-percent-plus-16-byte formula continues to apply
to all results. These direct named imports show the affected size classes.

| Fixture or metric | Previous build → new build in bytes | Previous → new ceiling in bytes |
| --- | ---: | ---: |
| DOM Popover raw, esbuild | 76,797 → 77,584 | 77,050 → 81,480 |
| DOM Popover raw, Vite | 77,529 → 78,324 | 77,753 → 82,257 |
| Vue Popover gzip, esbuild | 31,384 → 31,710 | 31,579 → 33,312 |
| Vue Popover gzip, Vite | 31,335 → 31,649 | 31,492 → 33,248 |
| DOM DateTimeRangePicker Brotli, esbuild | 31,971 → 32,188 | 32,087 → 33,814 |
| DOM DateTimeRangePicker Brotli, Vite | 32,123 → 32,277 | 32,203 → 33,907 |

Releasing the projection when a retained exit completes creates one further
overage in the esbuild named Vue TimePicker fixture. Its gzip size grows from
31,613 in the previous main build to 31,942 bytes. The ceiling rises from 31,929
to 33,556 bytes under the same formula.

## November 2026 layer dismissal

The document layer manager captures the dismissal and modal focus guard
generations once per outside pointer dispatch. Popup and selection controls
share one native capture listener. Each connection keeps its native observer
so the browser handles callback order, propagation, and exceptions. Dismissal
requires the same generation to remain at the top of the canonical stack.
An Escape that closes the top layer remains consumed when a close callback
throws after the stack changes.

The dismissal changes add up to 743 raw bytes and 280 gzip bytes to the
Popover and Tooltip fixtures compared with published DOM 0.24.1. The size
check exceeded eight existing threshold entries across direct and root named
imports. Only compressed metrics above their previous ceilings take the
measured candidate baseline. The existing five-percent-plus-16-byte formula
and raw ceilings apply throughout. There are no new external dependencies.

| Fixture | Published gzip / Brotli bytes | Candidate gzip / Brotli bytes | Previous → current gzip / Brotli ceilings |
| --- | ---: | ---: | ---: |
| Popover direct, esbuild | 22,835 / 20,261 | 23,060 / 20,485 | 22,866 / 20,358 → 24,229 / 21,526 |
| Popover direct, vite | 22,921 / 20,355 | 23,152 / 20,589 | 22,934 / 20,452 → 24,326 / 21,635 |
| Popover root, esbuild | 22,750 / 20,276 | 23,009 / 20,499 | 22,827 / 20,357 → 24,176 / 21,540 |
| Popover root, vite | 22,840 / 20,336 | 23,097 / 20,593 | 22,892 / 20,407 → 24,268 / 21,639 |
| Tooltip direct, esbuild | 23,809 / 21,129 | 24,046 / 21,343 | 23,863 / 21,260 → 25,265 / 22,427 |
| Tooltip direct, vite | 23,913 / 21,221 | 24,154 / 21,480 | 23,965 / 21,369 → 25,378 / 22,570 |
| Tooltip root, esbuild | 23,729 / 21,082 | 24,001 / 21,346 | 23,825 / 21,220 → 25,218 / 22,430 |
| Tooltip root, vite | 23,824 / 21,239 | 24,104 / 21,468 | 23,908 / 21,343 → 25,326 / 22,558 |

## November 2026 atomic reorder

Atomic reorder adds cohort admission, destination preview, and a single batch
commit shared by DOM and Vue. The Core transition keeps policy checks and tree
cycle admission in the same owner. The DOM preview checks only the selected
cohort against existing tree indexes. Replaying individual moves would expose
intermediate orders and repeat tree construction. A separate batch entry point
would also require consumers to choose a different control for the same gesture.

The direct and root named Reorder fixtures use updated budgets. These are the
direct fixture measurements and raw byte ceilings for both bundlers.

| Fixture | Raw / gzip / Brotli bytes | Raw ceiling |
| --- | --- | --- |
| DOM esbuild | 49,923 / 14,343 / 12,902 → 53,855 / 15,364 / 13,830 | 52,436 → 56,564 |
| DOM Vite | 50,448 / 14,387 / 12,951 → 54,454 / 15,413 / 13,886 | 52,987 → 57,193 |
| Vue esbuild | 61,956 / 18,363 / 16,489 → 65,968 / 19,417 / 17,454 | 65,070 → 69,283 |
| Vue Vite | 61,938 / 18,125 / 16,349 → 66,027 / 19,185 / 17,321 | 65,051 → 69,345 |

The root fixtures use their own measured compression results. All eight fixture
results retain their dependency closure. Unused Reorder imports erase on both
bundlers, and all nine packages fit the existing install ceilings.

Core's package JavaScript ceiling moves from 468,000 to 471,000 bytes. The
published `0.16.1` artifact contains 467,861 JavaScript bytes. The candidate
contains 470,922 bytes under both Node 24.22.1 locally and Node 24.22.3 in CI.
All 3,061 additional JavaScript bytes are in `reorder.js`, which grows from
13,175 to 16,236 bytes. The new ceiling leaves 78 bytes of headroom. Keeping
cohort normalization and atomic mutation in Core avoids duplicating portable
rules in the hosts. The npm and pnpm install budgets and the existing focused
Core bundle budgets still apply.

## November 2026 remote selection and temporal formats

Remote group selection raises the Tabular JavaScript ceiling from 165,000 to
174,000 bytes. The previous install baseline contained 161,497 JavaScript bytes.
The build measures 173,253 bytes and leaves 747 bytes below the new ceiling. The
versioned group contract, stale response checks, bounded delta application, and
query-scope reconciliation account for the added runtime. The implementation
uses the existing Core selection algebra and accepts only changed IDs from the
adapter, so the host retains neither the remote membership list nor a second
selection index.

The measured Tabular payload grows from 322,764 to 346,947 bytes, including
declarations and source maps. Its packed tarball grows from 70,916 to 76,197
bytes. The existing 5% allowance and 32-byte margin give a replacement payload
ceiling of 364,327 bytes, up from 338,935. The absolute declaration and source-map
ceilings continue to apply. The isolated npm and pnpm runs used the candidate
tarballs and reported the same dependency names as the existing baseline.

The focused named imports below exceeded the existing bundle allowances.
The measurements are raw, gzip, and Brotli bytes, respectively.

| Entry point | esbuild before → after | Vite before → after |
| --- | --- | --- |
| DOM Tabular | 28,871 / 8,665 / 7,809 → 30,447 / 9,136 / 8,256 | 28,548 / 8,490 / 7,647 → 30,038 / 8,930 / 8,063 |
| Tabular DataTable | 33,619 / 8,801 / 7,883 → 39,184 / 10,067 / 9,028 | 33,539 / 8,754 / 7,828 → 39,162 / 10,028 / 8,983 |
| Vue DataTable | 37,570 / 11,534 / 10,430 → 39,689 / 12,160 / 11,018 | 36,723 / 11,145 / 10,087 → 38,759 / 11,751 / 10,633 |
| Vue DataTreeGrid | 44,929 / 13,344 / 12,074 → 47,073 / 13,976 / 12,697 | 44,137 / 12,945 / 11,714 → 46,202 / 13,569 / 12,320 |
| Vue DateTimePicker | 165,190 / 46,349 / 39,146 → 175,214 / 49,887 / 42,081 | 165,733 / 46,159 / 39,002 → 175,720 / 49,682 / 41,849 |
| Vue DateTimeRangePicker | 155,050 / 44,951 / 38,142 → 165,998 / 48,808 / 41,315 | 155,486 / 44,764 / 37,977 → 166,408 / 48,533 / 41,110 |

Date-time format resolution and admission live in the two date-time picker
capabilities. Moving them out of the common picker reduced the esbuild Calendar
fixture from 62,244 to 46,362 bytes and kept it within its original allowance.
The six listed fixtures use the measured replacement baselines. The dependency
closure, unused-import erasure, and remaining fixture budgets use their existing
checks.

The October 25 input command addition raises Core's JavaScript package ceiling
from 467,000 to 468,000 bytes. The complete production artifact measures 467,600
JavaScript bytes before strict decimal-text admission, and 467,635 bytes after
rejecting JavaScript numeric/object coercion at the new step boundary. The added
NumberField set-value and decimal-step transitions
reuse Core's existing validation and exact decimal arithmetic; moving them into
Vue would duplicate portable semantics and increase host cost. Named NumberField
consumer fixtures and both bundlers pass, and all other package/install ceilings
remain unchanged. This admits the required additive commands with 365 bytes of
headroom rather than resetting the aggregate package budget.

The October 2026 performance repair makes consumer-install the shared owner of delivered-payload admission. Performance comparisons continue to report the historical complete-dist totals and ratios, but take the admitted byte ceiling from the existing `verification/consumer-install/baseline.json` through the same collector as installation checks. Reports record that policy's path, SHA-256 and per-package ceilings. Neither the performance baseline nor the packaging baseline is replaced. The independent runtime, allocation, retained-heap, category, absolute-package and installed-payload checks remain active.

The old performance totals predate the integrated features and disagreed with the already-recorded package surface. The five affected total-byte ceilings change ownership as follows; these replacement values were already enforced by the canonical packaging check:

| Package | Historical performance ceiling | Existing consumer payload ceiling |
| --- | ---: | ---: |
| Core | 868,401 | 1,056,313 |
| Form | 158,011 | 178,246 |
| Temporal | 204,942 | 284,879 |
| DOM | 1,525,797 | 2,242,137 |
| Vue | 1,890,118 | 2,412,190 |

This resolves conflicting package-admission decisions for the accepted Core JSON, Temporal, DOM and Vue additions; it does not classify measured runtime or allocation excesses as fixed. Preserving a second percentage over a different historical artifact would require either removing accepted functionality or maintaining two diverging budget decisions. The shared owner keeps one recorded payload allowance and preserves the stricter category/absolute gates. Identifier mangling was measured and rejected as a remedy: including source maps, it reduced most package totals by only 4–6% and increased Terminal's total. Runtime optimizations and their correctness/performance evidence are evaluated separately.

The October 2026 headless integration raises Tabular's JavaScript package ceiling from 160,000 to 165,000 bytes. The published 0.16.3 artifact contains 159,925 JavaScript bytes; the integrated build contains 162,388, an increase of 2,463 bytes (1.54%) and an excess of 2,388 over the old ceiling. Column reconciliation adds 1,264 bytes, row-selection semantics add 833, model state adds 294, and table/profile projection adds 72. These are the already-integrated column/default reconciliation and matching-selection contracts, not a new dependency or aggregate export. Removing those contracts would discard accepted functionality; their existing focused implementations are retained. All Tabular tests, both consumer bundlers and isolated installation checks passed before this decision. The replacement leaves 2,612 bytes of headroom; declaration, source-map, install and consumer-bundle budgets remain unchanged. The generated group evidence and implementation inventory are refreshed from the corresponding passing tests.

The October 2026 Form integration fixes ratchet only the `CalendarRoot` named-import consumer baseline. Across 130 Vue fixtures (260 independent esbuild/Vite results), only this fixture exceeded the existing 5%-plus-16-byte compressed-size limits; no external dependency names were added. Under esbuild, raw/gzip/brotli sizes move from 42,245/13,299/12,000 to 44,026/14,073/12,681 bytes. The old ceilings were 44,374/13,980/12,616, exceeded by 93 gzip and 65 brotli bytes. Under Vite, sizes move from 41,078/12,866/11,629 to 42,825/13,617/12,268; old ceilings were 43,148/13,526/12,227, exceeded by 91 gzip and 41 brotli bytes. The shared picker now respects inherited Form flags and native metadata ownership; its focused native-input helper enters this closure. Removing Calendar's redundant component wrapper and restricting DateTime submission-layout scanning to DateTime factories reduced the cost before accepting this increase. Duplicating Form semantics or weakening metadata precedence to meet the old ceiling would compromise the corrected behavior. After the Vue suite, SSR/hydration, Chromium, isolated installs, source maps, and reproducible builds passed, the measured sizes above became the replacement baselines; the existing tolerance formula and every other fixture remain unchanged. The maintainer explicitly authorized evidence-backed adjustments without a separate approval step. This decision accepts the measured consumer cost of the Form fixes and does not grant general bundle growth.

The pnpm workspace contains the published libraries `@sectile/core`, `@sectile/temporal`, `@sectile/virtual`, `@sectile/dom`, `@sectile/terminal`, and `@sectile/vue`, plus the documentation site. Every workspace project owns its source, build, tests, package contract, and project-specific verification. The repository root only orchestrates recursive project commands, validates workspace boundaries, checks repository documentation, and runs cross-package tests.

Workspace projects may depend on another package only through a declared `workspace:` protocol dependency and an exported package-name subpath. Published runtime and peer edges declare a tested floor, for example `workspace:^0.18.0`. Development-only edges may use `workspace:*`. Packaging preserves each declared floor. The release plan displays range updates when a planned workspace version leaves the supported range. Relative imports that escape a project, direct imports from another package's `src`, `dist`, or `.verification-dist`, and project scripts that reach into another project are rejected by the workspace boundary gate. This applies equally to libraries under `packages/*` and the documentation site.

The workspace lockfile pins the development toolchain. The published Vue peer floor is 3.5.42, which includes the [SSR renderer security fix](https://github.com/advisories/GHSA-g2v6-rqmx-r4w6). The Vue consumer compatibility unit installs the packed package with both its declared minimum Vue and the latest stable Vue allowed by the peer range. Each isolated consumer checks runtime imports, server rendering, hydration, interaction, and public declarations with TypeScript 5.7.3. The Vue and server renderer versions match within each fixture. The install footprint check uses the declared minimum so routine development upgrades preserve its comparison point.

For `@sectile/core`, production build input is `src/**/*.ts` excluding `src/internal/reference/**/*.ts`. Public structures live under `src/structures`; promoted composites, text, and revision use public facade files under `src`; state utilities, the editing implementation behind the text facade, reference models, and kernel mechanisms remain non-exported. Verification build input includes mirrored reference models and emits to `.verification-dist`, which is never packaged. `@sectile/temporal` owns civil date and wall-clock semantics. `@sectile/virtual` owns extent indexing and layout engines. Both depend only on exported Core subpaths and package only their own `dist` output. DOM and Vue expose these capabilities through the optional `./temporal` and `./virtual` entry points; their root entry points must remain loadable without either peer. Host adapters may consume those exported contracts, but renderer-neutral packages never depend back on a host package.

Recurring verification requires these canonical exports:

```text
.
./sequence
./range
./grid
./tree
./result
./adapter-runtime
./owned-controller
./listbox
./combobox
./slider
./tree-view
./tree-grid
./revision
./text
./package.json
```

The check is additive: it verifies that these required entries exist and resolve to their expected production files. It does not treat every additional export as a regression.

The root runtime must remain empty. Consumer import checks execute the required canonical subpaths through Node package resolution and compile a separate strict TypeScript project against the emitted declarations.

Every published package fingerprints its exported subpaths and complete public declaration closure, so a type-surface or export-map change cannot pass as incidental implementation work. Core additionally applies the semantic API gate: subpath additions are minor, export or error-code removals are breaking, new error codes require contract-impact review, and changed declarations require widening/addition versus narrowing/removal analysis. High-impact defaults are tied to exact source evidence; changing one is semantic breaking even when its TypeScript signature is unchanged. Updating a declaration baseline is explicit for each affected package; updating the Core semantic baseline also requires a classification and reason.

The core package footprint gate rejects reference files and applies separate byte ceilings to JavaScript, declarations, source maps, and the complete package. This keeps runtime growth visible without treating optional debugging metadata as runtime code. DOM and terminal code are emitted only by their own packages.

The August 2026 Core foundation expansion replaced the previous 1,125,000-byte total, 451,000-byte JavaScript, and 165,000-byte declaration ceilings with 1,140,000, 466,000, and 167,000 bytes respectively. The measured artifact was 1,132,182 bytes total, including 461,629 bytes of JavaScript and 165,166 bytes of declarations; the delta comes from the focused identity surface, canonical controller helpers, and public result-helper ownership. Two-bundler evidence showed zero raw-byte growth for existing focused Core imports, at most 34 bytes of brotli variation, and a 20-byte gzip side-effect closure for the new identity subpath. The replacement therefore ratchets aggregate install capacity without accepting a focused consumer tree-shaking regression.

The same work replaced Form's 40,000-byte JavaScript ceiling with 55,000 bytes after the built engine reached 52,462 bytes. The measured increase owns retained field/source indexes, chunked structural sharing, and selector-routed state publication; these remove whole-form work from field updates but add 4,653 bytes gzip in the largest measured `@sectile/vue/form` named fixture. Side-effect fixtures remained empty, optional Form installation remains isolated, and this explicit cost is accepted because runtime work and allocation take priority over compatibility and package convenience.

`@sectile/core/adapter-runtime` owns host-independent controller revision, reconciliation, notification, command projection, facade, and destruction behavior. Its public `createSemanticController` contract connects semantic reduction to projected effects without executing platform work. DOM and terminal packages decode host input into events before they call it, and retain listener lifecycle and effect execution. Host state equality is semantic and component-specific; adapter runtime code must not serialize arbitrary state to compare it.

`@sectile/core/owned-controller` owns what every control with a value of an owner shares: which of its values the application holds, what it proposes to that owner, when a change is told, and how other rules or values are taken up in place. The controllers of Core are built on it, and those of `@sectile/temporal` import it in place of a copy. It names no value, no platform and no component. An application uses the controllers and not this subpath.

Node-specific terminal integration is isolated behind `@sectile/terminal/node`; importing the terminal package root or another terminal subpath does not load `node:*` modules. Portable terminal keyboard and layout helpers remain separate exported subpaths so browser terminals can provide their own byte source while sharing normalized adapter input.

`@sectile/vue` depends on exported `@sectile/dom` projections rather than importing core implementation files or mutating elements after mount. Vue components own reactivity, lifecycle, compound-part context, and rendering. ARIA state, host event normalization, interaction semantics, and virtual scroll scheduling remain in `@sectile/dom`; aesthetic styling remains with the consumer. `@sectile/vue/virtual/core` renders only a layout plan and composes with existing semantic parts instead of moving collection state into the framework adapter. Its collection, popup, geometry, text, form, SSR/hydration, and dynamic-domain witnesses establish the public framework contract. Component export parity and family evidence are release gates rather than best-effort wrapper coverage.

The Virtual JavaScript package ceiling moved from 125,000 to 140,000 bytes after bounded measurement repair stabilized at 136,435 bytes. The 11,435-byte overage is owned by the 5,154-byte blocked-vector implementation plus repair, partition, and diagnostics paths in the grid and spatial engines. The accepted replacement ceiling leaves 2.6% headroom; it does not permit aggregate-import growth. Every layout remains an explicit side-effect-free subpath, and the consumer-bundle matrix verifies unused layout engines are absent from named imports. This trades package tarball bytes for bounded update allocation and avoids the former Proxy-backed array compatibility layer.

The September 2026 Virtual surface-framing migration moves portable collection reconciliation and surface-frame algebra into focused `@sectile/virtual/collection` and `@sectile/virtual/surface` subpaths. The built JavaScript package is 148,707 bytes, 12,272 bytes above the previous stabilized 136,435-byte artifact and 8,707 bytes above the old 140,000-byte ceiling. The two new emitted modules account for 19,255 bytes (`collection.js`) and 3,682 bytes (`surface.js`) before consumer tree-shaking. The declaration artifact is 48,147 bytes; its growth comes from the new collection/surface public contracts plus the Linear cross-extent surface added by the migration. Source maps remain within the existing 175,000-byte ceiling at 112,168 bytes. Independent esbuild and Vite evidence shows existing root and side-effect fixtures retain their prior closures; the representative Linear named import changes by only 144 raw bytes under esbuild and is byte-identical under Vite, with no added dependency closure. The new collection named fixture is 6,063/5,966 raw bytes and the surface named fixture is 2,605/1,879 raw bytes under esbuild/Vite respectively, while both side-effect-only fixtures erase to zero raw bytes. Consumer-install evidence moves the Virtual tarball baseline from 54,692 to 64,336 bytes; the packed runtime, declaration, and source-map categories are the same 148,707, 48,147, and 112,168 byte artifacts above. The npm and pnpm Vue install trees increase by 67,239 and 46,306 bytes respectively but remain within their previous install budgets, add no dependency names, and keep optional peers absent, so their baselines and every non-Virtual packed-package baseline remain unchanged. The accepted ceilings are therefore 153,000 bytes of JavaScript and 50,000 bytes of declarations, leaving about 2.9% and 3.8% headroom respectively without permitting aggregate-import growth. This ratchet accepts the install and type-surface cost of moving portable ownership into Virtual while preserving focused-subpath tree-shaking for existing consumers.

The same migration intentionally ratchets only the four existing Vue high-level Virtual named bundle baselines. A two-bundler audit of all 409 fixtures whose definitions were unchanged from the protected baseline found that only `VirtualList`, `VirtualGrid`, `VirtualMasonry`, and `VirtualSpatial` exceeded their prior 5%-plus-16-byte budgets; the other 810 comparable bundle results remain on their previous baselines and no external dependency closure expanded. Under esbuild/Vite, List moves from 45,047/45,280 to 65,826/66,111 raw bytes, 14,032/14,004 to 19,046/18,952 gzip bytes, and 12,537/12,525 to 17,092/17,013 brotli bytes. Grid moves from 57,620/57,975 to 71,668/72,066 raw, 17,493/17,420 to 20,640/20,548 gzip, and 15,673/15,654 to 18,557/18,504 brotli. Masonry moves from 53,119/53,367 to 68,598/68,908 raw, 16,413/16,329 to 19,780/19,643 gzip, and 14,677/14,661 to 17,757/17,657 brotli. Spatial moves from 50,971/51,343 to 62,887/63,282 raw, 15,791/15,751 to 18,564/18,484 gzip, and 14,055/14,038 to 16,611/16,543 brotli. In each case the old Vue-only `virtual-collection-model` leaves the closure while the focused Virtual collection and surface owners enter it; List also now reaches the shared Vue collection projector and Primitive through the stable surface anatomy. Side-effect fixtures still erase to zero, the low-level core representative shrinks slightly, and a separate DOM focused-import regression was removed rather than accepted. This targeted ratchet accepts the consumer-byte cost of canonical portable ownership, surface framing, bounded reconciliation, and direct high-level projection without granting broader Vue bundle growth.
