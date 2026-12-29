# @sectile/vue

## 0.34.0

### Changes

- feat(vue)!: name the props that hold IDs as templates write them (85c17fdcb)
- feat(vue)!: scroll the slides of a carousel, several at a time (336b569f2)
- feat(vue): show the images of a group together (9ea3870f1)
- fix(vue): mark the browser's day in a calendar that was rendered on another (f4cbb1017)
- fix(dom): keep the place of a month list that is narrow for a moment (60441de24)
- fix(vue): keep the notices of a table body apart (cc46183ef)
- fix(vue): put a space before the axis in the names of chart controls (d4bc72e27)
- feat(vue): register what a declared chart draws (4f6d6cd61)
- revert(opus)!: declare component data and write its examples as before (d46f2ae1b)
- feat(opus): declare component data without importing its types (a82fe3ee8)
- fix(vue): mark a disabled or read-only slider with several thumbs on its root (82fcf0306)
- feat(vue)!: report one value for a single selection everywhere (7b5aad8c4)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- feat(vue)!: give one meaning one name and one highlight model (569e64fce)
- fix(dom): keep the place and the sizes of a hidden virtual list (206c81854)
- feat(vue): accept categories that are moments on a chart axis (f364397b9)
- chore(verification): record sizes, contracts and owners of chart motion (152c9cbe1)
- feat(dom): move the marks of a chart to their new places (be50db53d)
- feat(dom)!: leave a menu in the page, and open popups from any element (73e897fff)
- feat(core)!: clear the value of a combobox once a person empties its text (aee71fefb)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(vue)!: draw items with the render and follow the page in one step (6fdebfedd)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- feat(vue)!: forward dates, tables, charts and forms to their controllers (6719d14a5)
- chore(verification): record the rules of text (b00bbc529)
- fix(vue)!: keep what a person types under trim, number and lazy (268c8c9df)
- chore(verification): record the rules of transfer (8a5ea49f4)
- fix(vue)!: keep the choice, the focus and the records in a transfer (0608b43c8)
- chore(verification): record the rules of reorder (05be56550)
- fix(vue)!: keep the records, the selection and the end of a move in reorder (393fbf3a2)
- chore(verification): record the rules of the combobox and text input (b441f3c46)
- fix(vue)!: keep one controller behind the combobox (d2ca33996)
- chore(verification): record the rules of popups and switches (fa0c347e1)
- fix(vue)!: keep one controller behind popup triggers and switches (0ccabd857)
- chore(verification): record the rules of menus (5154cfaf5)
- fix(vue)!: take new menu items without a new connection (c2a98fe1b)
- chore(verification): record the rules of changes, typed names and toasts (809b31f60)
- test(browser): type names in every list that finds items by them (a91568ab3)
- fix(vue)!: keep toasts and typed names through a render of the owner (bd5fdaa34)
- fix(vue)!: keep a code and a color through a change of their rules (00e750560)
- fix(vue)!: keep a typed number through a change of its rules (84e93cad4)
- test(browser): work the range controls by key, pointer and form (e264455f9)
- fix(vue)!: let a range control live through a change of its bounds (d13354ba8)
- fix(vue)!: keep a rotation, a tag and an edit while the page renders (76f6b08da)
- fix(vue)!: keep an edit, a request and a cursor while the page renders (7832d2fbd)
- fix(vue)!: keep a chosen value until its item arrives (fbef410e8)
- chore(verification): record the rules for pages, sources and formats (38a451c21)
- feat(vue): show loaded content and read a list page by page (91d854305)
- fix(form)!: wait for the owner of a controlled field before a submission (bc8f9d2ad)
- fix(overlay): keep the delays of a trigger while its popup is not mounted (ea740ee13)
- chore(verification): record the remote table surfaces (70f3d08c1)
- feat(tabular): let a source name its columns before the first answer (2d3c704b8)
- chore(verification): record the menu, spin button and overlay surfaces (2e792ba73)
- feat(menu): add checkable and radio items (8049f7e1c)
- feat(spin): let the owner take over a step and repeat a held button (1219cd098)
- feat(opus): whole text without motion, listbox content, reversed rulers (cc8fd0069)
- feat(toast): choose which toast leaves when all of them stay (01aed7b5f)
- feat(reorder): fixed items, edge scrolling and diagonal mouse drags (2dc2ac06e)
- fix(dom): let go of the elements of a finished connection (6d0d91eda)
- fix(overlay): respect disabled triggers and let nested popups leave on their own (a0fad2c06)
- feat(form): settle typed text before a submission and explain a refusal (67d45d250)
- feat(opus): show the provided text for a failed native constraint (83ff5590e)
- fix(dom): start toolbar keys from the focused item (d59cb2839)
- fix(dom): settle typed text on the value of its owner (06979cb95)
- feat(dom): keep keys, drags and focus while an application renders (04e1114ae)
- fix(vue): keep composed text in a lazy text field (9caec1e50)
- fix(tabular): keep headers, widths and pinned cells on their columns (812dd7a98)

## 0.33.1

### Changes

- test(browser): end the sheet drag inside the window (8cfc52850)
- fix(dom): let one Tab leave an overlay in every browser (3e35b9fc4)

## 0.33.0

### Changes

- feat(vue): tell a date-time picker slot its times (9fb1fd304)
- feat(calendar): keep the requested day of a list in view (535ed3aed)
- feat(calendar): scroll through the years and months behind the title (e491016a2)
- feat(vue): add a list of months to the day calendars (d10548919)
- fix(vue): let Escape pass through tabs (66325e2e3)
- fix(vue): keep a form inside a control from resetting that control (51d1d72a0)
- fix(vue): answer a native form reset in every control (04c127207)
- fix(temporal): settle date-time picks and answer native form resets (59d5a56ae)
- fix(temporal): correct picker bounds, keyboard, focus and form behavior (7ac93abb5)
- feat(opus)!: give the lightbox and command palette the dialog options and events (2aded3d9f)
- feat!: share one hover intent between tooltip, hover popover and shared triggers (ed315288f)
- feat!: use the common swipe gesture for toast (744d7d285)
- feat(vue): present switching overlays as a sheet (94cc793b4)
- refactor(vue): move the Drawer inline region out of the shared overlay root (62a72a109)
- feat(dom): change the placement and modality of an open overlay (a3853b0f7)
- fix: keep the focus request of a picker that is reconfigured as it opens (ec23ecac1)
- feat!: move the date and time pickers to the shared overlay host (2240a01f2)
- feat!: move combobox and tree select to the shared overlay host (2da86e591)
- feat!: move select and cascade select to the shared overlay host (fe4d175be)
- feat!: move both menus to the shared overlay composable (877d0695d)
- feat(dom)!: run both menus on the overlay host (e49d9bc0b)
- feat!: give menu button and context menu a list part (a107eb2ae)
- test(dom): cover the hidden anchor cases in a real browser (be9de059b)
- feat(dom)!: decide what a popup does while its anchor cannot be seen (b61acd6d7)
- fix(dom)!: measure whether the anchor can be seen as it paints (a973d6254)
- refactor(dom): give surface visibility one owner (cff138957)
- feat(opus)!: give popovers and tooltips a portal prop (db20766b5)
- test(dom): cover refused, accepted and abandoned swipe closes (5b732be82)
- feat(vue)!: drop anchored options from dialog, alert dialog and drawer props (967c4ad78)
- feat(vue)!: make an inline drawer a boolean prop (dbbf44c38)
- refactor(dom)!: give the swipe gesture its own module (a95ee932c)
- fix(dom): keep scroll offsets across a portal move (54654ca54)
- feat(vue)!: reference overlay parts only while they are mounted (53dc8e18f)
- refactor(vue): move overlay root behavior into composables (501b65c47)
- feat(dom)!: close an overlay once focus leaves it (41582faf5)
- feat(dom)!: ask before an overlay opens or closes (71cb1481c)
- fix(core): keep an anchored popup on the requested axis when shift can repair overflow (5b1c44f23)
- feat: let a URL field hold a fixed scheme in front of the typed address (b6594f102)
- refactor!: spell the URL and ID acronyms in upper case in public names (a0d2a4c0f)

## 0.32.2

### Changes

- refactor(tooling): call vue-tsc directly and drop the bridge workarounds (04b63ed83)
- build(deps): check Vue packages with TypeScript 6 and drop the SFC bridge (450254ed6)
- chore(deps): refresh the pinned minor and patch versions (dd377043d)
- fix(vue): fill the container in a vertical list until its width is observed (b4b297400)
- fix(vue): keep a reorder drag when the host renders the same order again (b83ec86a1)
- fix(vue): refresh only the value after a click or keydown on a form control (2ea2c5373)
- fix(vue): keep tabs stable and move focus when a tab or panel goes away (a2428fe13)
- perf(vue): render virtual collection items as keyed components (ff4541680)
- fix(dom): expose the chart drag mode so a stylesheet can show its cursor (32d73d075)
- fix(vue): disable step and view controls at their bounds (b5d2c780f)
- docs(vue): say which items a closed combobox gives its results slot (ff67fb168)
- fix(vue): keep the results a closing combobox showed while open (312f20004)
- refactor(dom): state the popup distance once in the position engine (e61bdfad0)

## 0.32.1

### Changes

- fix(dom): close a selection popup when Tab moves focus away (395cecb41)
- test(vue): cover the caller disabled state on input, select and chart control parts (1a7e73ac9)
- fix(vue): keep a caller disabled state on triggers and buttons that merged the root state over it (a7cb62d36)
- fix(vue): keep a popup trigger's own disabled state (9aff5a249)
- test(browser): hit the chart fixture's datum with a one-pixel-wide pointer tolerance (f8f0791d8)

## 0.32.0

### Changes

- feat(vue): draw month, year and week pickers in place (9ebe4c86b)
- fix(tabular): state the column layout of a grid in its server render (ce44100b4)
- perf(tabular): mark the rows of a merged group instead of asking :has() about cursor and selection (59bf28c55)
- fix(vue): ask for a window once after the patches of a virtual reconciliation (734ab7e65)
- fix(vue): connect the grid again when its root renders as another element (cc28a7089)
- fix(vue): keep the root's Tab stop with the connection after the first render (a75c9b4a6)
- fix(tabular): enter a grid at a cell the cursor accepts and keep its Tab stop when a detail comes or goes (8b2524148)
- fix(dom): keep one grid Tab stop as the cursor moves and when Vue renders a cell again (80713ed92)
- fix(dom): decide the grid entry cell from the projection so server and client agree (778330366)
- fix(pagination): keep a boundary control focusable when it has nowhere to go (7ef717fe8)
- fix(tabular): disable a group selection control only for its own reasons (036d3d39a)
- fix(dom): keep a group selection control focusable while its request is pending (54694c15a)
- fix(dom): begin an edit only in a cell that holds an editor (4e22d316f)
- docs(vue): re-measure the tabular virtual scale record after the focus restore fix (ee6fd9959)
- chore(verification): record the Tabular review fix surfaces (23f1c4bc4)
- fix(opus): apply the text field review findings (1ccd4c7ab)
- chore(verification): record the tel-format and text field rename surfaces (fba7cc825)
- refactor(core): define the tel policies type once in Core (40dbd6c73)
- chore(verification): regenerate the public signatures and the algorithm reuse record after the review fixes (f6e85ebb0)
- fix(dom): scope the single-selection radios of a table to that table (40741c137)
- docs(text): align the text field family record with the review fixes and name the example of a hierarchy-less URL scheme (1a36e700a)
- fix(password): conceal a disabled field and announce it, and keep the connection when options change (47872eb77)
- fix(search): keep the pending request when debounce changes and leave Escape to the layer when nothing clears (dbaf6d894)
- fix(tel): keep the issue across option changes, settle a draft on submission and restore on a native reset (abd7df649)
- fix(text): localize a standing issue once and follow inherited flags without reconnecting (8689215ad)
- fix(vue): report the new issue when the allowed URL schemes change (9becef60b)
- feat(vue): expose clear on EmailField, UrlField and TelField (026a1fea4)
- feat(vue): add PasswordField, SearchField, EmailField, UrlField and TelField (98e3ef96e)
- fix(tabular): draw and announce the row controls of a single selection as radios (d950cd312)
- chore(tabular): regenerate signatures, algorithm reuse and implementation evidence for the review fixes (20119ab91)
- fix(vue): follow the window layout in useTabularVirtual, report its failures and expose sortRuleLimit (37bd8ef85)
- chore(tabular): record the decisions, baselines and budget for interchange (d13d4eb0b)
- feat(vue): expose the cell range, the clipboard and the tabular exports (cba68b5f3)
- fix(vue): keep the virtual body contract in the controller owner (255ef9f48)
- chore(tabular): record the decisions, baselines and budget for virtual layouts (6bbde72a2)
- test(vue): measure the tabular virtual grid at 100,000 rows by 300 columns (62fb6dcce)
- feat(vue): render only the rows and columns a tabular scrollport shows (e7baa1bc5)
- feat(opus): add the typed tabular editors and the editing examples (1337aa551)
- feat(tabular): execute value commits in dom and expose the editor contract in vue (10e08bc54)
- chore(tabular): record the inventories, baselines and budget for detail rows and grouping (a2c2b8671)
- feat(dom): add the group-by trigger and cell widget focus (4285c1d35)
- feat(dom): project detail rows into DOM and Vue (3a7e22c90)
- chore(tabular): record the inventories, baselines and budget for selection modes and keyboard moves (f98b686d5)
- feat(opus): style the cursor and disabled rows, announce selection, and document the selection modes and keyboard map (adfb81561)
- feat(dom): project selection modes, disabled rows and the keyboard map into DOM and Vue (e84d5a787)
- chore(tabular): record the inventories, baselines and budget for body cell spans (e9259e6ba)
- feat(opus): draw merged Tabular cells and document spans (7bcc230a3)
- feat(dom): project merged body cells in tables, grids and Vue parts (2c3030908)
- chore(tabular): record the inventories, baselines and budget for column layout (915fbbb6e)
- feat(vue): expose the visible column order and let grids share the width left over (e0d3fb412)
- feat(vue): bind reorderable column headers and column move announcements (6e5d358a2)
- fix(vue): follow the match revision rename in the group selection fixtures and copy rules (1fe960320)
- fix(vue): type the body gap slot (d1edda987)
- feat(vue): expose cell and group display state (286d1738f)
- chore(tabular): drop the source import from the window cache and record the inventories and budget (0752a1627)
- feat(dom): project ARIA row offsets and gap-aware rows, expose pagination in Vue (95bf474bd)
- feat(dom): run the source with timeout and cancel and announce loads (77df4364a)
- feat(dom): bind sort triggers and filter controls to the Tabular query events (1d80e671f)
- fix(vue): name the chart region in server output (7aa4a1562)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.31.0

### Changes

- build(deps): update dependencies and pnpm (21a703d16)
- fix(timer): export the timer running change cause from the root (63f61276a)
- feat(dom)!: report open-change causes from collection and picker popups (f0ca71de0)
- feat(vue): export form component metadata for wrappers (D2) (a9c79da06)
- feat(vue): mark a required tree select on its combobox input (A4) (5a25c3715)
- feat(vue): project read-only listboxes and pass Escape from time columns (B47) (c5714ebce)
- feat(vue): bridge layout basis measurement (B48) (7c8afc9d7)
- feat(popover): open shared popovers from a resting pointer (B15) (b3d8955a1)
- feat(popover): open a click popover from a resting pointer (B12) (817573fe2)
- feat(overlay): share one popup across many triggers (B14) (5f808ef9b)
- feat(toolbar): project the pressed state of toggle items (B32) (745a03a7a)
- feat(dom): describe the chart cursor option from an element ID (B3) (fc84b7f51)
- feat(vue): add the ChartCandlestick layer component (B7) (21c371a80)
- feat(dom): track selected sections and their progress in the scroll spy (B52) (0adf28534)
- feat(temporal): read lenient date and time text (B33) (e818dbb03)
- feat(temporal): bound date-time calendars by the date-time limits (B35) (7639fb5fa)
- feat(vue): keep the active listbox option in view (B37) (e65ad882c)
- feat(vue): own the reorder move selection (B22) (301c11619)
- feat(dom): start a sequence drag after an activation distance (B23) (0e5561d69)
- feat(dom): let a host own the sequence reorder semantics (B19) (970f61a7d)
- feat(vue): tell the editable slot whether the draft is invalid (B38) (585e11dd5)
- fix(vue): leave Escape on a radio group to its popup (B31) (08eca3c61)
- feat(tabular): focus, restore and cancel grid editors (A28, A29, B26) (d8505f2b6)
- feat(grid): add GridEditor to the Vue grid (B27) (6ea250fc3)
- feat(vue): mark the navigation menu's current page (B16) (e499f7898)
- feat(vue): tell content slots whether they are present (B29) (668971c44)
- feat(reorder): read horizontal sequences right to left (B20) (12e1a72c2)
- feat(feed): keep the scrolling ancestor in place by default (B50) (00d7274b1)
- feat(reorder): disable single reorder items (B24) (8ffdb6de9)
- feat(virtual): make named virtual scrollports regions (B51) (f79f788d1)
- feat(tree-select): open the popup on a typed query (B41) (917f5c621)
- feat(tags-input): add delimited pastes as tags (B40) (6c34bb7e5)
- fix(vue): follow the host direction in sliders (B45) (52e6fb873)
- feat(transfer): move every movable item at once (B44) (07a37953e)
- feat(vue): start file uploads automatically (B43) (7e8bee32a)
- feat(file-input): report drags, accept pastes and remove one file (B42) (781df6687)
- feat(timer): report running changes (B28) (0ae1b23c2)
- feat(vue): let requestClose report a close reason (64b44a16f)
- feat(vue): reject tabular parts under another controller's Provider (74a501b94)
- feat(vue): expose the tree index on tree view and checkbox tree slots (4468af18f)
- build: move docs, the Vue tests, and the Virtual benchmark to Vite 8 (df68de313)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- fix(tabular): scope header ids to each table instance (739fd01fe)
- refactor(vue): give adapter source files complete subjects (26bf9daef)
- feat!: remove rating, stepper, and non-data form participation (1e04eec74)
- test(virtual): observe the jump paint when the frame applies it (269159423)
- fix(layer): paint moved top-layer surfaces and regions back (7081d5436)
- feat(disclosure): reveal collapsed panels through find-in-page (ff2974fdb)
- feat(progress): project native progress and meter roots (6a059bc4c)
- docs: describe top-layer layer host painting (09f84e76b)
- feat(toast): keep the viewport above top-layer layers (ee961d6b9)
- feat(layer): paint top-layer hosts in Core order (70598deda)
- fix(position): place popups shown in the browser top layer (b4f671a2f)
- build: refresh workspace dependencies (b56dc4352)
- feat(reorder): give tree reorder a single roving Tab stop (07db31bba)
- fix(toast): announce notifications through one viewport live region (2a1d8f47c)
- fix(a11y): keep form and combobox live regions registered (dfa7bc53d)
- feat(vue): server-render the DOM-owned accessibility state (dea7f3f1d)
- test(drag-drop): import package modules from verification output (770eeb3f7)

## 0.30.2

### Changes

- fix(vue): require the DOM patch that supplies label helpers (db413f854)

## 0.30.1

### Changes

- fix(vue): preserve accessible fallback names on adopted controls (8e5201a66)
- fix(reorder): retain handle focus across nested tree moves (15f7e2af6)
- fix(reorder): retire outgoing card semantics during transitions (e93506e3d)
- fix(a11y): preserve names on composed editors and buttons (33d6735e3)
- fix(a11y): complete carousel and tag control names on first render (c6cd4afd8)
- fix(reorder): expose valid column board and lane roles (9bf2a4698)
- fix(reorder): restore keyboard focus after a column move (e75208759)
- fix(pagination): preserve and server-render control names (27a8ec3f6)
- fix(carousel): preserve indicator names through hydration (ed30e24bf)
- fix(color-picker): render independent accessible swatches (573caebb0)
- fix(grid): render accessible roles and state before hydration (2b255e502)
- fix(checkbox-group): project readonly on checkbox items (2e740a894)
- fix(chart): guard built-in controls during pointer navigation (6e9979ca1)

## 0.30.0

### Changes

- test(chart): verify packed live navigation and trailing windows (6de03b095)
- feat(chart): support declarative trailing axis windows (4f4bbb222)
- feat(chart): expose consumed pointer navigation to DOM and Vue hosts (fb8040d61)
- fix(chart): preserve pointer capture during declarative data updates (b9ebcf329)

## 0.29.2

### Changes

- fix(virtual): keep fast scroll and measurement recovery bounded (1d2ad8968)

## 0.29.1

### Changes

- Require DOM 0.27.1 and Virtual 0.16.5 for the scroll anchor and sizing changes.
- test(virtual): run sizing transitions in the browser workflow (f6e5fc832)
- test(verification): attest virtualization API and package changes (c1faa2ab4)
- fix(virtual): apply Grid and Masonry size policies atomically (7df75fd39)
- fix(virtual): invalidate measurements after cross-size changes (e7dd30384)
- fix(vue): aggregate virtual grid measurements by row (e07a8a8a5)
- fix(virtual): preserve masonry lanes during measurement (60e0457b8)
- fix(dom): settle virtual scroll anchors after surface updates (749eb3495)

## 0.29.0

### Changes

- fix(vue): keep composition diagnostics below Form hosts (4c5df6656)
- test(verification): certify expanded chart and form package surfaces (a60812857)
- feat(chart): add radar geometry and shared radial guides (3ee8734bb)
- feat(chart): add weighted treemap layout and subtree navigation (3953c2043)
- feat(chart): encode exact scatter size as bubble area (17cbe3da3)
- feat(chart): render one composite mark per box summary (0ba96c24d)
- feat(chart): fill and query clipped range bands (30339d560)
- feat(chart): project step-after lines within each run (07159c055)
- feat(chart): preserve explicit gaps in ordered line runs (0e681991f)
- feat(chart): prepare waterfall balances before clipping (6ee96cc48)
- feat(chart): project and query temporal lane intervals (51c21e4ef)
- feat(chart): place a secondary y axis on the right (303e06c09)
- feat(chart): place grouped bars alongside stacks (bef51e084)
- feat(chart): stack signed bars by category and axis pair (ef29b11ec)
- perf(dom): reconcile chart assistive options by identity (71d900b38)
- perf(chart): synchronize only changed overlay outputs (1330c4025)
- feat(dom): let chart renderers own visual overlays (bb6646a69)
- fix(form): separate composition diagnostics from validation (a1c4f503d)
- test(verification): align checks with the released public APIs (8b3d34a01)

## 0.28.0

### Changes

- feat(scroll-spy): navigate observed headings in DOM and Vue (87e9e53b8)
- feat(temporal): browse calendar periods by available date (1c588ace3)

## 0.27.0

### Changes

- test(verification): record Escape ownership and context menu contracts (781b7e018)
- fix(menu): release context opening references after reconnection (3640b9ad0)
- feat(menu): accept geometry and focus for one context opening (8e9f6b076)
- fix(dom): yield Escape from fields without a draft (673025ca2)

## 0.26.0

### Changes

- fix(overlay): reduce anchor handoff overhead and verify package output (395239481)
- feat(vue): report committed popup anchor changes (210550bec)
- Popup anchor notifications require `@sectile/dom` `^0.24.3`.
- build: refresh supported workspace dependencies (7970b8b6e)
- test(browser): verify navigation submenu focus across inputs (09ca59e51)

## 0.25.0

### Changes

- chore(verification): record scoped API and package evidence (a4a6e23a5)
- feat(reorder)!: move selected items in a single batch (8124da8db)
- feat(feed)!: preserve anchors when prepending a feed window (378f4c3f6)
- feat(temporal): inherit editing formats from Vue providers (ca9d47021)
- fix(vue): preserve Popup part props and slots in declarations (908648b22)
- fix(a11y): preserve authored labels across DOM and Vue controls (d830af148)
- fix(drawer): cancel swipes when pointer capture is revoked (2a9750cf1)
- feat(slider): support RTL input and retain pointer ownership (a46b52413)
- fix(tabular): settle requests after rejected responses (6ee8a4ba2)
- fix(file-upload): retain independent configuration errors (45348597c)
- fix(form): honor native submit and reset cancellation (b06ffd428)

## 0.24.0

### Changes

- fix(vue)!: require the patched Vue SSR renderer (e12b6f378)
- fix(packaging): preserve published dependency ranges (d1cb1a5a5)
- test(vue): focus the pinned grid before keyboard navigation (a41c55039)
- fix(vue): defer initial virtual layouts until ready (f13253c8c)
- perf(vue): narrow choice and tree slot invalidation (3b7036b27)
- perf(dom): project Tabular cursor and selection changes incrementally (3b1327cde)
- test(vue): exercise the Grid selection slot on a rendered host (4e7ddeed8)
- perf(vue): narrow Tabular slot invalidation (0dff05c33)

## 0.23.0

### Changes

- chore(verification): record scoped public contract and package budgets (f4de504e1)
- perf(temporal): keep date-time format admission out of calendar bundles (e61747952)
- fix(interactions): resolve selection and precision review findings (212e741f6)
- docs(tree-select): document and exercise the selection display (3e55772b1)
- feat(tree-select): show accepted selection labels in idle inputs (c0f3151e7)
- docs(temporal): verify and document explicit Vue field formats (35220753b)
- feat(vue): share explicit temporal field formats with time choices (27d6eabd4)
- feat(temporal): admit explicit date-time picker formats (acb5715b9)
- docs(tabular): document and exercise the remote group adapter (67e38cf8c)
- feat(tabular): bind remote group selection controls across hosts (67bee8c76)

## 0.22.0

### Changes

- fix(menu): adopt controlled open before reconfiguring the trigger (062666315)
- test(browser): cover packed temporal choices and native clipboard (a9ec89991)
- chore(verification): record Temporal and Menu public artifacts (4dc35190b)
- fix(temporal): isolate native segment handling and keep staged range values (fd7645067)
- fix(temporal): preserve staged editing through ownership changes (6f133a4e8)
- feat(vue): add optional date-time picker time choices (dfda2a6f4)
- feat(temporal): make month and year pickers editable (2aee903e8)
- feat(temporal): separate date editing from calendar presentation (eb7a54f5d)
- feat(vue): support explicit date editing formats (14ee45fb7)
- feat(vue): expose active range anchors (b1c9f630c)
- fix(vue): mark both period range endpoints (dfa64889b)

## 0.21.0

### Changes

- test(vue): distinguish public channel retirement from payload retention (b9baca0b7)
- chore(verification): qualify overlay ownership and consumer contracts (725544111)
- fix(overlays): preserve explicit native geometry across browser versions (a57b291ff)
- fix(vue): preserve adopted element ownership through component roots (031542dd1)
- fix(vue): derive resolved picker types from shared props (f3b5020f6)
- feat(vue): share the anchored positioning option bridge (1c13f7860)
- fix(dom): project canonical anchor geometry through native CSS (bdef3181b)

## 0.20.1

### Changes

- test(vue): cover keyless toast events in packed browser verification (2b4093cd3)

## 0.20.0

### Changes

- fix(temporal): preserve native history in fully connected range fields (34440cc44)
- fix(tree-select): preserve browser-owned query edits through controlled settlement (bf921678f)
- test(input): compare native IME peers and preserve textarea Return behavior (44481b97d)
- test(browser): exercise public packed inputs and scope timing evidence (7b48a637d)
- fix(verification): align deferred composition contracts and native source lifetime (04bfe4b9f)
- feat(inputs): complete numeric intents and native editing ownership (2a0d46d0a)
- fix(vue): initialize deferred TextField from current controlled value (07719293d)
- feat(reorder): expose tentative interaction and explicit confirmation (40c8a2bec)
- feat(media-gesture): admit authored interactive drag origins (67a1a2c60)
- fix(vue): restore retained Drawer focus after inline projection (f957c5f29)
- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.19.0

### Changes

- fix(vue): keep Form contracts below mounted control integration (3e9249e84)
- fix(vue): preserve Form contracts across SSR and native controls (9c72f4d6f)
- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.18.3

### Changes

- chore(verification): refresh virtual declaration fingerprints (03533c90)
- perf(vue): reuse normalized virtual slot children (7701d3f1)
- perf(vue): let virtual refs own their registration cleanup (c468190b)
- fix(vue): recognize virtual host refs across element realms (f3a24625)
- fix(vue): unify virtual collection root scrollport styles (c7efd7b9)
- fix(vue): cancel superseded tabular source work before invocation (e6891d56)
- perf(vue): preserve picker types while improving tree shaking (a85b69ff)
- perf(vue): share native field and range connection lifecycles (c280a940)
- perf(vue): capture form callbacks and reuse metadata aliases (64cc151e)
- fix(virtual): stabilize native document anchor settlement (42f04351)
- test(vue): add copyable manual IME evidence (30afa96f)

## 0.18.2

### Changes

- fix(vue): preserve combobox native editing across policy updates (b6898658)
- fix(dom): chain controlled native text edits (9701ce2f)
- fix(dom): preserve consecutive IME composition handoff (06da090f)
- fix(vue): preserve native editing sessions (31dabe51)
- refactor(vue): group overlay presence and input owners (3f128c9f)
- refactor(vue): group Virtual host responsibilities (9ad8ed5d)
- refactor(vue): separate Tabular host responsibilities (c116f615)
- refactor(vue): group Temporal host responsibilities (34f4de9a)
- refactor(vue): separate Form host responsibilities (e2490f57)
- refactor(temporal): separate values fields and pickers (0917e5f6)

## 0.18.1

### Changes

- perf(vue): mark range calendar factories pure (890dfeca)
- perf(vue): reuse picker selection event type (b770e797)
- perf(vue): trim range calendar bundle closure (ad42e725)
- fix(vue): map PromiseLike inspection failures (b5b442d5)
- fix(vue): keep collection slot projections readonly (4dcb3d6c)
- fix(vue): publish menu path before item invalidation (b4563202)
- perf(vue): compact item projection invalidation (16918c44)
- perf(vue): bound collection item slot invalidation (a37e1ce8)
- fix(vue): retire obsolete virtual hosts (df3453ff)
- fix: resolve P2 runtime regressions (05dd838e)

## 0.18.0

### Changes

- perf(vue): trim conditional presence closure (276c5353)
- fix(vue): project date cell availability (172a9252)
- fix(dom): preserve calendar focus entry (0821a616)
- fix(dom): preserve nullable composite focus entry (7e553eb5)
- fix(tabular)!: enforce context-only group rows (905e4589)
- feat: support conditional exit presence (2244d16f)

## 0.17.0

### Changes

- feat(vue)!: expose high-level virtual scrollports (7cab8044)
- feat(vue)!: support virtual scrollport targets (8bd2805e)
- feat(dom)!: support document virtual scrollports (7fdb9d81)

## 0.16.6

### Changes

- fix(vue): project combobox filter visibility (f77c401d)
- fix(vue): abandon queued tabular requests on cancel (ebba9f5b)

## 0.16.5

### Changes

- fix(vue): route period paging through Temporal navigation (e0a13204)

## 0.16.4

### Changes

- fix(temporal): complete period picker behavior and bound year pages (abee0134)

## 0.16.3

### Changes

- fix(temporal): unify period picker value contracts (e26f481c)

## 0.16.2

### Changes

- perf(chart): reduce renderer and passive component bundle cost (4a516d8c)
- fix(menu): bound submenu registration to affected owners (5783cc98)
- fix(grid): project only changed host state (14f33eaf)
- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)
- fix(menu): project only changed interaction state (d2257b33)
- fix(dom): resolve menu clicks through registered event paths (fdaa71f5)
- fix(menu): complete retained reopen focus handoff (13a834f9)

## 0.16.1

### Changes

- perf(dom): bound menu item registration (3b445d20)
- fix(vue): align chart controlled publication (8da799e1)
- fix(vue): restore focus on retained popup reopen (38ef91d2)
- fix(chart): surface projection failures (5853f84c)

## 0.16.0

### Changes

- chore(virtual): integrate latest main (feabacae)
- test(vue): stabilize virtualizer state fixture (2601cede)
- test(vue): align controlled tabular fixture (cd1034ea)
- test(vue): bound tabular fixture access (95beb930)
- test(vue): pin browser verification host (72758419)
- test(vue): align layout host fixtures (f1244695)
- test(vue): model virtual list scroll range (e53fb8e8)
- fix(vue): preserve virtual exposed refs (c65ab970)
- chore(virtual): complete surface migration delivery (084a9713)
- feat(tabular)!: align virtual surface geometry (635759b2)
- feat(vue)!: migrate virtual spatial contract (90a9b674)
- feat(vue)!: migrate virtual masonry contract (38027ec4)
- feat(vue)!: migrate virtual grid contract (2645e32c)
- feat(vue)!: rebuild virtual list contract (a714961e)
- feat(vue)!: add shared virtual host kernel (19db86b3)
- feat(vue): add virtual surface anatomy (852adfd0)
- feat(virtual): add collection projection owner (c17ec9e4)

## 0.15.1

### Changes

- fix(presence): complete transient exit lifecycle (c48f51dd)

## 0.15.0

### Changes

- feat(presence): normalize transient surface lifecycle (b8538e06)

## 0.14.2

### Changes

- fix(verification): keep reproducibility orchestration at root (89f20c08)
- refactor(verification): reuse prepared builds for reproducibility (57b47892)
- refactor(verification): reuse package build artifacts (95deaf13)
- chore(verification): close chart audit gates (1e143db4)
- fix(chart): complete host effects before callbacks (e486488e)
- fix(dom): preserve exact generated identities (c6d28579)

## 0.14.1

### Changes

- feat(positioning): unify anchored popup contracts (7db920e6)
- feat(release): support independent package versions (a7f50440)

## 0.14.0

### Changes

- fix(chart): harden controller runtime contracts (8536c5e1)

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- test(verification): close package contract evidence (cc8747ff)
- fix(tabular): canonicalize state and resource bounds (54465180)
- perf(vue): split temporal picker capabilities (dc6da1e3)

## 0.12.0

### Changes

- fix(tooling): make verification cross-platform (90ffec27)
- fix(vue): commit controlled IME input once (cd7d124c)
- docs(chart): verify production examples (2bbd5023)
- chore(chart): refresh package verification baselines (3d244928)
- fix(vue): preserve equal chart navigation declarations (fae13324)
- chore(chart): wire public package contracts (70f28c32)
- feat(vue): compose chart controller ownership (fa35b948)
- feat(vue): declare chart composition (26ed00b0)
- fix(form): preserve focus and host API boundaries (84eb62c9)
- fix(vue): accept stable IDs in virtualizer (521d815e)
- test(chart): close release performance gates (b3a791be)
- test(chart): integrate release verification gates (3d793f0a)
- fix(vue): preserve typed chart ownership (4afc6f7c)
- fix(vue): focus tokenized tab identities (d92ccfca)
- feat(vue): add reactive chart composition (2289b723)
- chore(chart): isolate adapter peer boundaries (744bb793)
- feat(identity)!: support numeric stable identities (bceed9af)
- feat(chart): establish package topology (8194706d)

## 0.11.1

### Changes

- perf(virtual): reduce layout rebuild allocations (17b45f3)

## 0.11.0

### Changes

- perf(virtual): patch spatial geometry incrementally (387ac25)
- build(packages): compact published JavaScript (19a4ba7)
- feat(form)!: model submission outcomes and related issues (db8abf1)
- perf(virtual): repair sparse collection updates (04e9142)
- perf(virtual): retain keyed domains across Vue updates (9771ce8)

## 0.10.0

### Changes

- fix(vue): reconfigure dynamic interaction state (b3d7bd3)
- perf(vue): measure changed virtual rows eagerly (4f3ba09)
- perf(vue): measure new virtual rows incrementally (65243ae)
- refactor(vue): use shallow refs for element handles (ee916dd)
- fix(dom)!: preserve native text editing semantics (8317807)

## 0.9.0

### Changes

- fix(positioning)!: keep anchored overlays visible (09923c0)
- refactor(vue)!: make tabular sources controller-owned (003507b)

## 0.8.0

### Changes

- fix(hosts)!: complete semantic runtime alignment (c0f4ed8)
- test: cover performance alignment regressions (74de555)
- docs: scope performance engineering rules (c542973)
- fix(hosts): cancel stale lifecycle work (2a36b13)
- perf(virtual): bound Vue projection work (b6cc7d6)
- refactor(positioning)!: remove floating ui (0ae4140)
- feat(vue)!: add granular form selectors (4acb2df)
- refactor(vue)!: delegate semantic reconciliation (6e78f58)
- perf(virtual)!: add bounded measurement repair (65b5c5b)
- feat(core): add bounded geometry layout (c380773)
- perf(packages): split optional consumer entrypoints (f3fe66e)
- perf(packages): standardize published source maps (75193b9)
- perf(tooling): accelerate workspace verification (9843c31)
- feat(form): track value baselines and reinitialize (1891564)
- feat(virtual): bootstrap omitted sizes from DOM (a0435b5)
- test(form): add browser integration evidence (7d7b05f)
- test(form): cover complete scenario matrix (63036f7)
- build(form): integrate package tooling (9f1675c)
- feat(form): define typed submissions (84bbd12)
- feat(form): restore uncontrolled control defaults (2c933cd)
- feat(form): harden field participation (bc99987)
- feat(form): complete submission lifecycle (2a7c7fa)
- feat(form): extract renderer-neutral form package (9825324)
- feat(tabular): add checkbox range selection (7127e60)
- refactor(hosts)!: aggregate Tabular host exports (9600493)
- refactor(hosts)!: isolate optional capability families (db31333)
- fix(tabular): reuse checkbox component for selection (3543f3d)
- refactor(vue)!: rename tabular component factories (16d5831)
- feat(vue)!: bind tabular components to typed controllers (d4027e5)
- fix(vue)!: type tabular body slots (e86043d)
- feat(vue)!: simplify tabular row composition (4bd1591)
- feat(repo): integrate tabular release surface (75eb050)
- fix(dom): preserve controlled field editing state (5e85e7e)
- test(vue): prove raw tabular virtualization (4702d81)
- feat(vue): add tabular profile components (2b59248)
- perf(vue): optimize automatic virtual list resizing (7c9daf4)
- fix(vue): preserve controlled IME composition (cdc6884)
- test(vue): register cascade list form participation (ac38911)
- feat(api): expose cascade list entry points (832dfa6)
- test(vue): cover cascade list behavior (0e4ef84)
- feat(vue): add cascade list composition (bb6b431)
- test(range): add cross-host projection evidence (42abba6)
- feat(meter-group): add host adapters (b3fece5)
- feat(progress): add exact task progress (c37253d)
- feat(meter): add exact read-only meter (2c21052)
- feat(core): add exact scalar foundation (44545d1)
- refactor(adapters)!: isolate optional virtual integrations (56f1f2d)
- fix(positioning): unify anchored overlay spacing (a07d0ce)
- perf(vue): update virtual components by changed window (9cc8078)
- perf(vue): reconcile virtual collections incrementally (5fbb361)
- feat(vue): add declarative virtual collections (05eca48)
- chore(signatures): record picker anchor API (059d392)
- fix(vue): omit children from native void elements (3fc8020)
- fix(positioning): preserve picker spacing and alignment (b509212)
- chore(signatures): record popup positioning API (1c730b1)
- feat(positioning): unify anchored popup engines (ee9b659)
- fix(positioning): keep floating layers attached on scroll (df0726d)
- fix(popover): align focus and modal contracts (fb49828)
- fix(vue): expose accessible label resolvers (d0cde6f)
- feat(vue): expose toast composable (7e301bd)

## 0.7.0

### Changes

- fix(vue)!: align public prop contracts (233ce2a)
- fix(vue)!: clarify virtual layout ownership (71336e5)

## 0.6.0

### Changes

- fix(vue): verify hydration in actual browsers (8e4f159)
- feat(temporal): require explicit calendar reference dates (06fbb40)
- refactor(result)!: localize package error codes (ff18537)
- build(api): fingerprint every public package (5dee1c2)
- feat(vue): project virtual layouts (7406222)
- fix(vue): prevent redundant popup reconnections (bfaf166)

## 0.5.0

### Changes

- fix(vue): preserve native IME ownership (1d7b6be)
- fix(vue): suppress fragment fallthrough warnings (b1300e7)
- feat(calendar): expose complete year-view composition (acd820f)
- refactor(vue)!: expose inline temporal calendar (58b410f)
- fix(vue): prevent portalled popup scroll jumps (cf196fd)
- perf(vue): define collection reconciliation costs (4423665)
- docs(vue): define hydration evidence contract (b232fda)
- docs(vue): define controlled reconciliation contract (33cffee)

## 0.4.0

### Changes

- feat(form)!: harden Vue form contracts (7828c74)
- feat(vue): support unmounting closed popups (5e3ee14)
- fix(verification): suppress successful stage logs (350a390)
- fix(vue): expose camelCase event listeners (eb95454)
- feat(vue): support deferred portal targets (d07571b)
- docs(vue): define adopted element contract (9582873)
- fix(vue): preserve adopted slot element structure (e3ca4ba)
- docs: define runtime host and verification contracts (8adf47e)
- test(property): shrink cross-host parity failures (67f0bd4)
- refactor(runtime): harden text and terminal lifecycles (8031b73)
- test(verification): require vue projection evidence (77cca90)
- fix(vue): reconcile dynamic collection domains (ef33ef3)
- feat(errors): close public failure codes (952e8cb)
- refactor(runtime): centralize host controller lifecycle (1c5dafe)
- fix(vue): enforce focus and ownership contracts (05bb0fc)
- fix(selection): reconcile collection policy across hosts (be137fb)
- fix(release): make verification clean and interactive (bc4fe61)

## 0.3.0

### Changes

- docs(api): replace reference tables with definition lists (6afb424)
- feat(drawer): add cross-host drawer primitive (e4a3f45)
- fix(docs): constrain host select popup (76312c9)
- feat(popup): unify outside interaction handling (b1f97ed)
- fix(dialog): prevent documentation modal lockup (66b1b9b)
- fix(verification): run workspace checks sequentially (815c7f8)
- feat(popup): complete modal, select, and toast behavior (f191464)
- feat(vue): promote package to public release (1303f4b)
- fix(release): avoid expected failure annotations (2985c30)

## 0.2.1

### Minor Changes

- Promote the complete headless Vue package to the public release set.

## 0.1.0

### Minor Changes

- Add the initial headless Vue package and checkbox compound components.
