# @sectile/dom

## 0.33.0

### Changes

- fix: correct what the browser checks show in Safari (7d3712326)
- feat(vue)!: scroll the slides of a carousel, several at a time (336b569f2)
- feat(vue): show the images of a group together (9ea3870f1)
- fix(dom): keep the place of a month list that is narrow for a moment (60441de24)
- perf(dom): fetch the pointer drag of columns when a header is bound (c194fa16f)
- feat(dom): connect a chart with the parts it uses (e753d7675)
- fix(dom): show no focus ring after a press (b13cba4dd)
- fix(opus): answer the pointer at once where a text is cut (dd557551b)
- revert(opus)!: declare component data and write its examples as before (d46f2ae1b)
- feat(opus): declare component data without importing its types (a82fe3ee8)
- build(deps): update the pinned versions, TypeScript 7.1 and pnpm 12.31 (b8e861107)
- fix(dom): keep the last place of a card that leaves its column (6da5650b2)
- feat(vue)!: give one meaning one name and one highlight model (569e64fce)
- fix(dom): give a 12-hour hint one day period (d35bd3367)
- fix(dom): keep the place and the sizes of a hidden virtual list (206c81854)
- fix(dom): draw the spokes of a radar and their names where they are (af364d6cf)
- feat(dom): write the moments of a categorical axis as dates (0ccf8f13e)
- chore(verification): record sizes, contracts and owners of chart motion (152c9cbe1)
- feat(dom): move the marks of a chart to their new places (be50db53d)
- fix(dom): keep a WebGL chart on screen when one of its series goes away (05bb90157)
- feat(dom)!: leave a menu in the page, and open popups from any element (73e897fff)
- feat(core)!: clear the value of a combobox once a person empties its text (aee71fefb)
- test(dom): prove that a failing value callback leaves no old choice on the page (399a3d504)
- chore(verification): record the last findings of the review of Core (c76a43daf)
- fix(dom)!: follow the focus and the form into shadow trees and lists (3886e44cf)
- chore(verification): record the controllers of dates and the corrections beside them (fe0ecedf8)
- feat(dom)!: connect dates to the controllers of Temporal (5c8feb214)
- chore(verification): record the rules of text (b00bbc529)
- feat(dom)!: show a text on the text controller of Core (8ccba44a4)
- chore(verification): record the rules of transfer (8a5ea49f4)
- feat(dom)!: show two lists on the transfer controller of Core (0114ef6fc)
- chore(verification): record the rules of reorder (05be56550)
- feat(dom)!: move items by the rules of Core and keep a move that still fits (f7cb8fba5)
- chore(verification): record the rules of the combobox and text input (b441f3c46)
- feat(dom)!: connect the combobox and text fields to the rules of Core (87bf62768)
- chore(verification): record the rules of popups and switches (fa0c347e1)
- feat(dom)!: connect popups and switches to the controllers of Core (182a23a96)
- chore(verification): record the rules of menus (5154cfaf5)
- feat(dom)!: connect every menu to one controller of Core (cded65a22)
- chore(verification): record the rules of changes, typed names and toasts (809b31f60)
- feat(dom)!: connect toasts, timers and typed names to Core (aa7c3d1a4)
- feat(dom)!: connect codes and colors to the controllers of Core (35c9b13de)
- fix(dom)!: read numbers and quantities from the controllers of Core (e54e30bde)
- fix(dom)!: drag a thumb by the place it was pressed at (e59ac28e6)
- fix(dom)!: leave the text and the slide to the person who uses them (507327459)
- fix(dom)!: leave the focus with the person who uses the page (1fd4bc1c2)
- fix(dom)!: leave keys and focus with the control that has them (e8b74373e)
- chore(verification): record the rules for pages, sources and formats (38a451c21)
- feat(dom): reveal text that is cut off (a26713b73)
- feat(dom): scroll at the edges during a drag (09f18d8ed)
- feat(dom): show a number field in its format (c80f3b60e)
- feat(dom): connect data sources, page sources and loaded content (771e4d97d)
- fix(form)!: wait for the owner of a controlled field before a submission (bc8f9d2ad)
- fix(dom): notice a focused element that is removed (9cede820b)
- fix(overlay): keep the delays of a trigger while its popup is not mounted (ea740ee13)
- fix(chart): draw and point at the right place under a transform (0be44e7bf)
- chore(verification): record the menu, spin button and overlay surfaces (2e792ba73)
- test(dom): cover the close causes of every choice popup (0c2de4b3f)
- feat(menu): add checkable and radio items (8049f7e1c)
- feat(spin): let the owner take over a step and repeat a held button (1219cd098)
- fix(core): keep the item a longer typed name still matches (b0789a8f6)
- fix(dom): focus a popover that moves to its anchor while it opens (4920e898f)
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
- fix(tabular): keep headers, widths and pinned cells on their columns (812dd7a98)

## 0.32.2

### Changes

- fix(dom): keep a refused range out of a form (e89a23b61)

## 0.32.1

### Changes

- fix(dom): let one Tab leave an overlay in every browser (3e35b9fc4)

## 0.32.0

### Changes

- feat(calendar): keep the requested day of a list in view (535ed3aed)
- feat(calendar): scroll through the years and months behind the title (e491016a2)
- feat(dom): follow a scrolled list of calendar months (e7ee346f0)
- perf: resize a column without restyling the whole table (af01074d6)
- perf: stop restyling whole subtrees while scrolling and reordering (b003b5e97)
- refactor(dom): keep internal picker notes out of the shipped declarations (f6556f336)
- fix(temporal): settle date-time picks and answer native form resets (59d5a56ae)
- fix(temporal): correct picker bounds, keyboard, focus and form behavior (7ac93abb5)
- fix(opus): let a controller open panels like open did (556749b03)
- fix(dom): retire a controlled tooltip when the next one opens (f615e5cd0)
- fix(dom): close a hover popup when the pointer jumps away (43f4fffd1)
- feat(opus)!: present overlays as sheets on narrow screens (48a42502f)
- feat(opus)!: give the lightbox and command palette the dialog options and events (2aded3d9f)
- feat!: share one hover intent between tooltip, hover popover and shared triggers (ed315288f)
- feat!: use the common swipe gesture for toast (744d7d285)
- feat(dom): change the placement and modality of an open overlay (a3853b0f7)
- fix: keep the focus request of a picker that is reconfigured as it opens (ec23ecac1)
- fix(dom): place a popup before it takes focus (9468dd36b)
- feat!: move the date and time pickers to the shared overlay host (2240a01f2)
- feat!: move combobox and tree select to the shared overlay host (2da86e591)
- feat!: move select and cascade select to the shared overlay host (fe4d175be)
- refactor(dom): share the anchored popup host (031fa7565)
- test(dom): cover the default menu button alignment in both directions (c6d8b0352)
- feat!: move both menus to the shared overlay composable (877d0695d)
- feat(dom): add layer methods to the popup menu connections (df8a11c07)
- feat(dom): hide a submenu while its parent item is out of sight (02e0ae73b)
- feat(dom)!: run both menus on the overlay host (e49d9bc0b)
- feat!: give menu button and context menu a list part (a107eb2ae)
- fix: fade a popup while its anchor cannot be seen (834653850)
- fix(dom): move on with Tab from an element outside the Tab order (bb6011764)
- refactor(dom): free the anchored strategy from the popup controller (e45daa29e)
- test(dom): cover the hidden anchor cases in a real browser (be9de059b)
- feat(dom)!: decide what a popup does while its anchor cannot be seen (b61acd6d7)
- fix(dom)!: measure whether the anchor can be seen as it paints (a973d6254)
- refactor(dom): give surface visibility one owner (cff138957)
- refactor(dom): make anchored placement a strategy (ccfd2c807)
- test(dom): cover refused, accepted and abandoned swipe closes (5b732be82)
- refactor(dom): give edge placement its own strategy module (2c69d9623)
- refactor(dom)!: give the swipe gesture its own module (a95ee932c)
- fix(dom): keep scroll offsets across a portal move (54654ca54)
- feat(dom)!: close an overlay once focus leaves it (41582faf5)
- feat(dom)!: ask before an overlay opens or closes (71cb1481c)
- feat(dom): put popup families on one overlay host (0f3caf59f)
- fix(dom): do not isolate a modal's own content for a layer rendered inside it (4c50775ad)
- feat(core)!: add close reasons, hidden layers and focus leaving to the layer stack (63d02b943)
- fix(dom): keep layers opened from a modal overlay interactive (fd9a25934)
- fix: keep the popup arrow on a straight edge and withdraw it past its anchor (87f992547)
- fix(core): keep an anchored popup on the requested axis when shift can repair overflow (5b1c44f23)
- feat: let a URL field hold a fixed scheme in front of the typed address (b6594f102)
- refactor!: spell the URL and ID acronyms in upper case in public names (a0d2a4c0f)

## 0.31.0

### Changes

- fix(dom): place a reorder drop by the pointer line when items wrap (404ca35cd)
- feat(core): remove the last tag with Backspace in an empty tags input (3848ba33d)
- fix(dom): notify the subscribers of fields that an issue points at (84562e295)
- perf(dom): keep form participant order and scroll-spy targets incrementally (ec35334d0)
- fix(dom): expose the chart drag mode so a stylesheet can show its cursor (32d73d075)
- perf(dom): read the presence ignore list without a set (170784c19)
- fix(opus): let component transitions win over the shared feedback fade (ce228819e)
- fix(dom): do not hold a closing element for colour feedback transitions (e0dddf30c)
- refactor(dom): state the popup distance once in the position engine (e61bdfad0)

## 0.30.1

### Changes

- fix(dom): close a selection popup when Tab moves focus away (395cecb41)

## 0.30.0

### Changes

- feat(temporal): pick whole weeks and admit periods that overlap the bounds (a644594f0)
- fix(tabular): resize one column without changing the others (7231f3263)
- feat(tabular): lift a dragged column and open the gap while it moves (2b806743b)
- chore(verification): classify the span group owner and record the baselines after the style recalculation fix (097df5775)
- fix(tabular): state the column layout of a grid in its server render (ce44100b4)
- perf(tabular): mark the rows of a merged group instead of asking :has() about cursor and selection (59bf28c55)
- fix(dom): keep following no anchor across the mutations of an unsettled viewport (2bfd5b141)
- fix(virtual): end the pending correction when a mutation leaves no anchor to follow (61088c9c0)
- fix(virtual): keep the correction of consecutive patches when one of them removes the anchor (2d88dc3ed)
- fix(virtual): follow the physically upper neighbour of a replaced anchor in a reverse flow (85cd7feca)
- fix(virtual): keep the viewport at its offset when entries replace the active anchor (6b15a1a02)
- fix(vue): connect the grid again when its root renders as another element (cc28a7089)
- fix(vue): keep the root's Tab stop with the connection after the first render (a75c9b4a6)
- chore(verification): record the signatures and baselines after the grid stop owner (502bf71c9)
- fix(dom): give the grid one owner of its Tab stop (a1546a7d8)
- chore(verification): record the evidence and baselines after the grid focusability query (91a266b1e)
- fix(tabular): ask the grid entry cell once per generation and keep the stand-in cell one the cursor accepts (fe8abc3ab)
- chore(verification): record the evidence and baselines after the grid entry disabled-cell fix (42a0e5d0a)
- fix(tabular): enter a grid at a cell the cursor accepts and keep its Tab stop when a detail comes or goes (8b2524148)
- fix(dom): keep one grid Tab stop as the cursor moves and when Vue renders a cell again (80713ed92)
- chore(verification): record the signatures and baselines after the grid entry hydration fix (7cb2c56b5)
- fix(dom): decide the grid entry cell from the projection so server and client agree (778330366)
- fix(dom): keep the controls before the cells of a grid in the forward Tab order (2bab450a9)
- fix(pagination): keep a boundary control focusable when it has nowhere to go (7ef717fe8)
- chore(verification): record the signatures and baselines after the review fixes (c0dfd0b0a)
- fix(dom): remove the tabindex a table added when its connection ends (54d6eebc2)
- fix(tabular): disable a group selection control only for its own reasons (036d3d39a)
- fix(tabular): toggle a group row from the state the view shows (5d2b3de6e)
- fix(dom): keep a group selection control focusable while its request is pending (54694c15a)
- chore(verification): record the signatures and baselines after the locale and example fixes (a3cfe6154)
- fix(dom): fold menu typeahead text without the host default locale (6a578dc6e)
- fix(dom): keep focus in the table when a control of a body notice leaves with the notice (7a81cfffc)
- feat(grid): move to the row and grid edges with Home, End, Ctrl+Home and Ctrl+End (2642aa1d9)
- fix(dom): read a group disclosure from the view the row shows (c70d9eb97)
- fix(dom): keep focus in a DataTable cell whose focused control the host removes (a2b251a2c)
- fix(dom): scroll a grid cell out from under a pinned column (b7fdc5f56)
- fix(dom): begin an edit only in a cell that holds an editor (4e22d316f)
- fix(dom): render the tab index of a tree grid row disclosure on the server (4425ef8a7)
- fix(dom): take the controls inside a registered cell or detail out of the Tab sequence (5a8734804)
- fix(dom): keep a focus restore from pulling a virtualized grid back to its cursor cell (e8e3737c8)
- chore(verification): record the Tabular review fix surfaces (23f1c4bc4)
- fix(dom): ask Tabular for column drop admission and keep host-placed focus after a header goes (802a4b52a)
- chore(verification): record the tel-format and text field rename surfaces (fba7cc825)
- refactor(core): define the tel policies type once in Core (40dbd6c73)
- fix(dom): keep grid focus through a removal that Chromium reports as a focusout (2e43ae193)
- chore(verification): regenerate the public records after the integrated review fixes (605d8ffcb)
- fix(dom): keep a refused row checkbox in sync and let AltGr characters start an edit (325bfb820)
- fix(dom): return focus to the current cell when a closing detail held it (f0f24064f)
- fix(dom): lay out a grow-only pinned column at the default size (38d4ab898)
- fix(dom): order span columns once per projection and bound the resize minimum (a78c5b282)
- fix(dom): mark a refused column drop position during a pointer drag (9bc7f1d92)
- chore(verification): regenerate the public signatures and the algorithm reuse record after the review fixes (f6e85ebb0)
- fix(dom): scope the single-selection radios of a table to that table (40741c137)
- fix(password): conceal a disabled field and announce it, and keep the connection when options change (47872eb77)
- fix(search): keep the pending request when debounce changes and leave Escape to the layer when nothing clears (dbaf6d894)
- fix(tel): keep the issue across option changes, settle a draft on submission and restore on a native reset (abd7df649)
- fix(text): localize a standing issue once and follow inherited flags without reconnecting (8689215ad)
- feat(dom): add password-field, search-field, tel-field and text validity connections (f58b54ae9)
- fix(tabular): draw and announce the row controls of a single selection as radios (d950cd312)
- fix(dom): restore the projected value on Escape, fail orphaned commits on dispose and keep text selection copyable (f7666bc2e)
- feat(dom): mark the whole column drag, its input and a blocked gap on the tabular root and headers (7032da9c4)
- chore(tabular): record the decisions, baselines and budget for interchange (d13d4eb0b)
- feat(dom): bind copy and paste of a grid's cell range to the clipboard (73c47e2f9)
- feat(vue): render only the rows and columns a tabular scrollport shows (e7baa1bc5)
- feat(opus): add the typed tabular editors and the editing examples (1337aa551)
- feat(tabular): execute value commits in dom and expose the editor contract in vue (10e08bc54)
- chore(tabular): record the inventories, baselines and budget for detail rows and grouping (a2c2b8671)
- feat(dom): add the group-by trigger and cell widget focus (4285c1d35)
- feat(dom): project detail rows into DOM and Vue (3a7e22c90)
- fix(dom): scroll the focused cursor cell into view and clear sticky headers (d24ad1b0b)
- chore(tabular): record the inventories, baselines and budget for selection modes and keyboard moves (f98b686d5)
- feat(dom): project selection modes, disabled rows and the keyboard map into DOM and Vue (e84d5a787)
- fix(dom): keep the cross-host virtual fixtures and viewport walk in step with column layout (f80527a51)
- chore(tabular): record the inventories, baselines and budget for body cell spans (e9259e6ba)
- feat(opus): draw merged Tabular cells and document spans (7bcc230a3)
- feat(dom): project merged body cells in tables, grids and Vue parts (2c3030908)
- chore(tabular): record the inventories, baselines and budget for column layout (915fbbb6e)
- feat(dom): total table width, focusable reorder headers and grid header re-projection (37ea689ea)
- feat(vue): expose the visible column order and let grids share the width left over (e0d3fb412)
- feat(dom): lay out, resize, reorder and pin Tabular columns through root custom properties (157528695)
- chore(tabular): record the inventories, benchmark and budget for the display state (b8488e80f)
- feat(dom): project cell and group display state (c972c2e2e)
- chore(tabular): drop the source import from the window cache and record the inventories and budget (0752a1627)
- feat(dom): project ARIA row offsets and gap-aware rows, expose pagination in Vue (95bf474bd)
- fix(dom): resolve the async lifecycle review findings (de99492a5)
- feat(dom): run the source with timeout and cancel and announce loads (77df4364a)
- fix(tabular): resolve the sort and filter review findings (95fc318e9)
- chore(tabular): record the policy inventories and the footprint budget (90aeec51f)
- feat(dom): bind sort triggers and filter controls to the Tabular query events (1d80e671f)
- docs: describe each package with highlights and entry points (04a7f22d1)
- docs: give every README the same short layout (a872459e4)

## 0.29.0

### Changes

- fix(timer): export the timer running change cause from the root (63f61276a)
- fix(dom): stop popup entry focus from scrolling the page (755983440)
- test(dom): cover date-time pickers in the focus-return parity check (315498922)
- fix(dom): keep Combobox focus in its input when an option is pressed (c4fe3d1d7)
- fix(dom): return focus once a controlled popup actually closes (5c0f4b459)
- feat(dom)!: report open-change causes from collection and picker popups (f0ca71de0)
- fix(pin-input): replace a filled cell on typed entry (e0c06fd49)
- feat(vue): project read-only listboxes and pass Escape from time columns (B47) (c5714ebce)
- feat(popover): open shared popovers from a resting pointer (B15) (b3d8955a1)
- feat(popover): open a click popover from a resting pointer (B12) (817573fe2)
- feat(overlay): share one popup across many triggers (B14) (5f808ef9b)
- feat(toolbar): project the pressed state of toggle items (B32) (745a03a7a)
- feat(dom): own tooltip press dismissal and replacement (B13) (f8f4d9e5b)
- feat(dom): publish the pending chart drag region (B4) (d690a5302)
- feat(dom): describe the chart cursor option from an element ID (B3) (fc84b7f51)
- feat(dom): track selected sections and their progress in the scroll spy (B52) (0adf28534)
- feat(temporal): read lenient date and time text (B33) (e818dbb03)
- feat(temporal): bound date-time calendars by the date-time limits (B35) (7639fb5fa)
- feat(vue): own the reorder move selection (B22) (301c11619)
- feat(dom): start a sequence drag after an activation distance (B23) (0e5561d69)
- feat(dom): let a host own the sequence reorder semantics (B19) (970f61a7d)
- feat(tabular): focus, restore and cancel grid editors (A28, A29, B26) (d8505f2b6)
- feat(menu): activate menuitem links on Enter and Space (B17) (f32eb2c2c)
- feat(reorder): read horizontal sequences right to left (B20) (12e1a72c2)
- feat(feed): keep the scrolling ancestor in place by default (B50) (00d7274b1)
- feat(reorder): disable single reorder items (B24) (8ffdb6de9)
- fix(slider): press the thumb that can leave a shared edge (B46) (2f847240e)
- feat(tags-input): add delimited pastes as tags (B40) (6c34bb7e5)
- feat(pin-input): fill cells from a paste (B39) (53e156470)
- feat(transfer): move every movable item at once (B44) (07a37953e)
- feat(file-input): report drags, accept pastes and remove one file (B42) (781df6687)
- feat(timer): report running changes (B28) (0ae1b23c2)
- fix(dom): use a typeable space in derived temporal edit formats (71ea4e1b0)
- refactor(dom): name the presence motion module with its subject (d06ad2bce)
- style: use single quotes and drop statement semicolons (5a8efa3f5)
- fix(tabular): scope header ids to each table instance (739fd01fe)
- refactor(dom): give host source files complete subjects (9d116f151)
- feat!: remove rating, stepper, and non-data form participation (1e04eec74)
- test(stepper): record the narrowed stepper option signatures (458512d6c)
- fix(stepper): keep DOM and Terminal steppers on manual activation (8daa084a1)
- fix(position): place top-layer CSS-route roots against the viewport (b53984e6a)
- fix(menu): repaint a moved top-layer menu surface (d8033e869)
- perf(layer): load the top-layer painter only with a layer host (bc92be0ce)
- fix(position): reselect the route when a root leaves the top layer (f362a6108)
- fix(layer): paint moved top-layer surfaces and regions back (7081d5436)
- fix(accordion): scope find-in-page reveals to owned panels (916e3676e)
- fix(menu): keep ArrowUp root movement on DOM navigation menus (b98f402ed)
- refactor(menu): resolve horizontal menu arrows in Core (d21b62c4e)
- refactor(fields): share draft Escape and blur settlement (f8adcc1af)
- feat(disclosure): reveal collapsed panels through find-in-page (ff2974fdb)
- fix(checkbox): leave native checkbox inputs their own checked semantics (247c04a93)
- feat(progress): project native progress and meter roots (6a059bc4c)
- docs: describe top-layer layer host painting (09f84e76b)
- feat(toast): keep the viewport above top-layer layers (ee961d6b9)
- feat(layer): paint top-layer hosts in Core order (70598deda)
- fix(position): place popups shown in the browser top layer (b4f671a2f)
- build: refresh workspace dependencies (b56dc4352)
- feat(reorder): give tree reorder a single roving Tab stop (07db31bba)
- fix(toast): announce notifications through one viewport live region (2a1d8f47c)
- fix(dom): give data grids a Tab entry before a cell is current (016535c68)
- fix(a11y): keep form and combobox live regions registered (dfa7bc53d)
- feat(vue): server-render the DOM-owned accessibility state (dea7f3f1d)
- test(drag-drop): import package modules from verification output (770eeb3f7)

## 0.28.1

### Changes

- test(tree-grid): verify authored editor label preservation (5a376942a)
- fix(reorder): retain handle focus across nested tree moves (15f7e2af6)
- test(dom): verify shared accessible control contracts (42a4ed458)
- fix(a11y): preserve names on composed editors and buttons (33d6735e3)
- fix(a11y): complete carousel and tag control names on first render (c6cd4afd8)
- fix(dom): project readonly only on supported control roles (bb300daf3)
- fix(grid): adopt cell semantics without redundant DOM writes (3fd2c0d59)
- fix(reorder): expose valid column board and lane roles (9bf2a4698)
- fix(reorder): restore keyboard focus after a column move (e75208759)
- fix(pagination): preserve and server-render control names (27a8ec3f6)
- fix(carousel): preserve indicator names through hydration (ed30e24bf)
- fix(color-picker): render independent accessible swatches (573caebb0)

## 0.28.0

### Changes

- test(chart): verify packed live navigation and trailing windows (6de03b095)
- fix(chart): harden gesture bounds and settlement after review (f22a16564)
- feat(chart): expose consumed pointer navigation to DOM and Vue hosts (fb8040d61)
- fix(chart): keep pointer gestures active across unchanged view updates (edcb57ab9)
- fix(chart): preserve pointer capture during declarative data updates (b9ebcf329)

## 0.27.2

### Changes

- fix(virtual): keep fast scroll and measurement recovery bounded (1d2ad8968)

## 0.27.1

### Changes

- test(verification): attest virtualization API and package changes (c1faa2ab4)
- fix(virtual): apply Grid and Masonry size policies atomically (7df75fd39)
- fix(virtual): invalidate measurements after cross-size changes (e7dd30384)
- fix(vue): aggregate virtual grid measurements by row (e07a8a8a5)
- fix(dom): settle virtual scroll anchors after surface updates (749eb3495)

## 0.27.0

### Changes

- test(verification): certify expanded chart and form package surfaces (a60812857)
- feat(chart): add radar geometry and shared radial guides (3ee8734bb)
- feat(chart): project weighted hierarchy as sunburst rings (6678b6d11)
- feat(chart): encode exact scatter size as bubble area (17cbe3da3)
- feat(chart): fill and query clipped range bands (30339d560)
- feat(chart): preserve explicit gaps in ordered line runs (0e681991f)
- feat(chart): place a secondary y axis on the right (303e06c09)
- refactor(chart): share ordered mixed renderer batches (8fe178460)
- perf(dom): reconcile chart assistive options by identity (71d900b38)
- perf(chart): synchronize only changed overlay outputs (1330c4025)
- feat(dom): let chart renderers own visual overlays (bb6646a69)
- fix(form): separate composition diagnostics from validation (a1c4f503d)
- test(verification): align checks with the released public APIs (8b3d34a01)

## 0.26.0

### Changes

- feat(scroll-spy): navigate observed headings in DOM and Vue (87e9e53b8)

## 0.25.0

### Changes

- test(verification): record Escape ownership and context menu contracts (781b7e018)
- fix(menu): release context opening references after reconnection (3640b9ad0)
- fix(dom): keep listbox Escape admission at the native boundary (09901c787)
- fix(dom): settle visible drafts without recommitting accepted fields (2cfaa2c7f)
- feat(menu): accept geometry and focus for one context opening (8e9f6b076)
- fix(dom): fall back to the popup trigger when focus return fails (c7553f184)
- fix(dom): preserve Escape when inline collections have nothing to close (3f80d1678)
- fix(dom): yield Escape from fields without a draft (673025ca2)
- fix(dom): yield Escape from closed choice popups (11c9df289)
- fix(dom): let focused controls handle Escape before layer dismissal (dd8003065)

## 0.24.3

### Changes

- fix(dom): release popup placement after retained exit (1ce8b9061)
- fix(overlay): reduce anchor handoff overhead and verify package output (395239481)
- fix(dom): retain popup placement through anchor changes (efa0a110c)
- build: refresh supported workspace dependencies (7970b8b6e)
- fix(dom): preserve focus when a pointer opens a submenu (05e4e4198)

## 0.24.2

### Changes

- fix(dom): keep dismissal ownership within one input (f474ecb7b)

## 0.24.1

### Changes

- fix(dom): preserve Feed scroll when focusing a prepended anchor (ff0a3cfa9)

## 0.24.0

### Changes

- chore(verification): record scoped API and package evidence (a4a6e23a5)
- feat(reorder)!: move selected items in a single batch (8124da8db)
- feat(feed)!: preserve anchors when prepending a feed window (378f4c3f6)
- fix(virtual): read signed offsets and rebase on direction changes (e66a5c5f8)
- fix(popup): resolve containing block scale and anchor visibility (c16ae7a27)
- fix(a11y): preserve authored labels across DOM and Vue controls (d830af148)
- fix(drawer): cancel swipes when pointer capture is revoked (2a9750cf1)
- feat(slider): support RTL input and retain pointer ownership (a46b52413)
- fix(form): honor native submit and reset cancellation (b06ffd428)

## 0.23.1

### Changes

- fix(packaging): preserve published dependency ranges (d1cb1a5a5)
- fix(tabular): reconcile projection and package verification (e678bb590)
- perf(dom): project Tabular cursor and selection changes incrementally (3b1327cde)

## 0.23.0

### Changes

- chore(verification): record scoped public contract and package budgets (f4de504e1)
- fix(interactions): resolve selection and precision review findings (212e741f6)
- feat(tree-select): show accepted selection labels in idle inputs (c0f3151e7)
- feat(temporal): admit explicit date-time picker formats (acb5715b9)
- feat(tabular): bind remote group selection controls across hosts (67bee8c76)

## 0.22.0

### Changes

- fix(temporal): settle blank ranges before form submission (35560c47e)
- fix(temporal): retain times in empty controlled date-time ranges (6b210ae5f)
- chore(verification): record Temporal and Menu public artifacts (4dc35190b)
- fix(temporal): isolate native segment handling and keep staged range values (fd7645067)
- fix(temporal): preserve staged editing through ownership changes (6f133a4e8)
- feat(vue): add optional date-time picker time choices (dfda2a6f4)
- feat(temporal): make month and year pickers editable (2aee903e8)
- feat(temporal): separate date editing from calendar presentation (eb7a54f5d)
- feat(vue): support explicit date editing formats (14ee45fb7)
- fix(menu): preserve pointer focus and dismiss one level (cf935a800)
- fix(temporal): preserve segments during field editing (f8bfee314)

## 0.21.0

### Changes

- chore(verification): qualify overlay ownership and consumer contracts (725544111)
- fix(overlays): preserve explicit native geometry across browser versions (a57b291ff)
- fix(dom): project canonical anchor geometry through native CSS (bdef3181b)
- feat(dom): separate anchored flip and shift policies (868388119)

## 0.20.1

### Changes

- fix(dom): ignore non-string keys in toast shortcuts (162c4a8ed)

## 0.20.0

### Changes

- fix(temporal): preserve native history in fully connected range fields (34440cc44)
- fix(tree-select): preserve browser-owned query edits through controlled settlement (bf921678f)
- feat(inputs): complete numeric intents and native editing ownership (2a0d46d0a)
- feat(reorder): expose tentative interaction and explicit confirmation (40c8a2bec)
- feat(media-gesture): admit authored interactive drag origins (67a1a2c60)
- fix: repair interaction delegation and balance continuous verification (03b35fe3b)

## 0.19.0

### Changes

- feat(packages): integrate headless improvements independently of styled UI (240190bf4)

## 0.18.3

### Changes

- fix(dom): preserve reset effects during replacement validation (46849b95)
- fix(dom): preserve scroll during popup focus transitions (5d6d2cfb)
- perf(dom): share construction and positioned popup ownership (5e74216e)
- fix(dom): fence virtual publications and resolve quirks viewports (0872bb0a)
- fix(dom): fence form callbacks and restore owned summaries (c2eb09a7)
- fix(dom): retain pinch pointer ownership through capture loss (f26dbb7a)
- perf(dom): share native text event dispatch without changing editing (c1fd254a)
- fix(virtual): stabilize native document anchor settlement (42f04351)

## 0.18.2

### Changes

- fix(dom): chain controlled native text edits (9701ce2f)
- fix(dom): preserve consecutive IME composition handoff (06da090f)
- fix(dom): preserve native text editing ownership (c23c892f)
- refactor(dom): group scalar and interaction support (1342af07)
- refactor(dom): group identity choice and focus helpers (0a5eb9eb)
- refactor(dom): separate text input foundations (243ca87e)
- refactor(dom): group overlay infrastructure by responsibility (f847030e)
- refactor(dom): separate Virtual host responsibilities (1e0b0dc5)
- refactor(dom): group Tabular host responsibilities (906549b9)
- refactor(dom): split Form host responsibilities (1d6f7630)
- refactor(dom): group Temporal adapters by responsibility (6a90a2fe)
- refactor(dom): group Chart implementation by responsibility (49cbf994)

## 0.18.1

### Changes

- fix(dom): settle mixed validation assimilation failures (00f1a182)
- fix(dom): settle PromiseLike inspection failures (1607d5f5)
- test(hosts): align nested facade completion (504f58e0)
- fix(dom): scope grid native focus completion (ab57a932)
- fix(dom): release detached modal snapshots (2c2d8b7f)
- fix(dom): preserve sibling layer ownership (96a2a404)
- fix(dom): synchronize chart hit geometry (d37d19ae)
- fix(dom): preserve deferred grid focus publication (90d5dec8)
- fix(runtime): complete adapter publication (d7c1c5e9)
- fix(dom): drain proposal callbacks (505b6afc)
- docs(dom): update positioning contract (809ccc9a)
- test(dom): track refreshed form event owner (13b23728)
- perf(dom): index form event owners (3c2293d8)
- fix(dom): serialize form topology aborts (c5f37855)
- fix(dom): preserve treegrid cell domains (f715ed18)
- fix: resolve P2 runtime regressions (05dd838e)

## 0.18.0

### Changes

- fix(dom): preserve backward text selection (e4b6862a)
- fix(dom): bound malformed text reconciliation (83328d17)
- fix(dom): preserve calendar focus entry (0821a616)
- perf(dom): batch initial form participants (a7490ce1)
- fix(dom): reconcile dirty state on participant replacement (3e9c53da)
- fix(form): invalidate validation on topology changes (9b5f7c36)
- fix(dom): preserve nullable composite focus entry (7e553eb5)
- fix(dom): clear canceled validation on reinitialize (66469790)
- feat: support conditional exit presence (2244d16f)

## 0.17.0

### Changes

- perf(dom): restore virtual bundle budget (f0f49829)
- feat(dom)!: support document virtual scrollports (7fdb9d81)

## 0.16.7

### Changes

- perf(dom): index Tabular Grid event targets (93162298)
- perf(dom): index Tabular Grid projection (8995c20d)
- perf(dom): retain DataTable column projection (18879993)
- perf(dom): index projected DataTable rows (9ba58879)

## 0.16.6

### Changes

- fix(form): bound deep path lookup and issue relation output (590c13fc)

## 0.16.5

### Changes

- fix(temporal): complete period picker behavior and bound year pages (abee0134)
- perf(form): index repeated field path lookups (c1365bf6)

## 0.16.4

### Changes

- perf(dom): keep period picker reducers out of base bundles (585606a6)
- fix(temporal): unify period picker value contracts (e26f481c)
- fix(temporal): preserve boundary calendar projections (6e28d1c0)

## 0.16.3

### Changes

- fix(form): preserve repeated values and cleared issue ownership (9590b912)

## 0.16.2

### Changes

- perf(chart): reduce renderer and passive component bundle cost (4a516d8c)
- fix(menu): bound submenu registration to affected owners (5783cc98)
- fix(choice): preserve explicitly cleared highlights (11336e71)
- fix(feed): preserve explicit null cursors across window updates (914a2849)
- fix(grid): project only changed host state (14f33eaf)
- refactor(tooling): enforce declared workspace boundaries (b234dbc8)
- refactor(build): share package compiler and reproducibility runners (f04f338d)
- refactor(types): consolidate public declaration checks (1ade9204)
- fix(menu): project only changed interaction state (d2257b33)
- fix(dom): resolve menu clicks through registered event paths (fdaa71f5)
- fix(menu): complete retained reopen focus handoff (13a834f9)
- fix(dom): restore virtual scroll after rejected queries (25ac99a5)
- fix(checked-controls): complete committed callback publication (bbd2a570)
- fix(layer-stack): drain cleanup after callback errors (7557e56f)
- fix(dom): emphasize Chart selection state (94ff6c3f)
- fix(dom): align Chart overlay with canvas viewport (341f949e)
- fix(dom): improve Chart interaction rendering (c11ee554)

## 0.16.1

### Changes

- test(dom): refresh chart signature evidence (b2ffb10e)
- perf(dom): bound menu item registration (3b445d20)
- fix(dom): roll back WebGL renderer resources (88cc1fe0)
- fix(dom): complete compound chart interactions (62ea945d)
- fix(chart): surface projection failures (5853f84c)
- fix(chart): reconcile controlled domain ownership (48f989a4)

## 0.16.0

### Changes

- chore(virtual): integrate latest main (feabacae)
- perf(dom): restore virtual focused tree shaking (35d6c4d6)
- test(dom): align virtual public type fixture (24948a36)
- chore(virtual): complete surface migration delivery (084a9713)
- feat(dom): add virtual surface frame connection (3bb5fdd3)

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
- chore(verification): close chart audit gates (1e143db4)
- fix(chart): complete host effects before callbacks (e486488e)
- fix(dom): preserve exact generated identities (c6d28579)

## 0.14.1

### Changes

- feat(positioning): unify anchored popup contracts (7db920e6)
- feat(release): support independent package versions (a7f50440)
- fix(dom): preserve native dialog tab navigation (ac20adbd)

## 0.14.0

### Changes

- fix(dom): harden chart host projection (1772ce61)
- fix(runtime): complete publication before callbacks (974dd3f9)

## 0.13.1

### Changes

- No package-specific changes.

## 0.13.0

### Changes

- refactor(adapters): use semantic controllers (c90683b4)
- fix(tabular): canonicalize state and resource bounds (54465180)

## 0.12.0

### Changes

- feat(chart)!: use profile-aware hit regions (dfa9b943)
- fix(tooling): make verification cross-platform (90ffec27)
- test(dom): verify chart interaction matrix (8d04f26d)
- docs(chart): verify production examples (2bbd5023)
- chore(chart): refresh package verification baselines (3d244928)
- test(dom): verify chart rendering in browser (8927aacd)
- chore(chart): wire public package contracts (70f28c32)
- feat(dom): translate chart navigation input (d29fdf2a)
- feat(dom): retain chart rendering resources (d6d860de)
- fix(form): preserve focus and host API boundaries (84eb62c9)
- test(dom): verify WebGL2 on real hardware (6c08d42f)
- test(chart): integrate release verification gates (3d793f0a)
- test(dom): cover chart peer isolation (d26a485f)
- feat(vue): add reactive chart composition (2289b723)
- chore(chart): isolate adapter peer boundaries (744bb793)
- feat(dom): connect interactive chart surfaces (b4a1fe0d)
- feat(dom): add chart rendering backends (12e4e4f4)
- feat(identity)!: support numeric stable identities (bceed9af)
- feat(chart): establish package topology (8194706d)

## 0.11.1

### Changes

- No package-specific changes.

## 0.11.0

### Changes

- build(packages): compact published JavaScript (19a4ba7)
- feat(form)!: model submission outcomes and related issues (db8abf1)

## 0.10.0

### Changes

- fix(dom)!: preserve native text editing semantics (8317807)

## 0.9.0

### Changes

- fix(positioning)!: keep anchored overlays visible (09923c0)

## 0.8.0

### Changes

- fix(hosts)!: complete semantic runtime alignment (c0f4ed8)
- test: cover performance alignment regressions (74de555)
- docs: scope performance engineering rules (c542973)
- fix(hosts): cancel stale lifecycle work (2a36b13)
- perf(virtual): bound Vue projection work (b6cc7d6)
- refactor(positioning)!: remove floating ui (0ae4140)
- feat(dom)!: add granular form subscriptions (c9cb0ee)
- refactor(dom): use canonical core controllers (50b22d0)
- feat(dom): add internal positioning engine (a29610f)
- feat(core): add selection expression algebra (6a2311a)
- perf(packages): split optional consumer entrypoints (f3fe66e)
- perf(packages): standardize published source maps (75193b9)
- refactor(core): enforce module DAG (5526b11)
- perf(tooling): accelerate workspace verification (9843c31)
- feat(form): track value baselines and reinitialize (1891564)
- test(form): cover complete scenario matrix (63036f7)
- build(form): integrate package tooling (9f1675c)
- feat(form): define typed submissions (84bbd12)
- feat(form): harden field participation (bc99987)
- feat(form): complete submission lifecycle (2a7c7fa)
- feat(form): extract renderer-neutral form package (9825324)
- feat(tabular): add checkbox range selection (7127e60)
- refactor(hosts)!: aggregate Tabular host exports (9600493)
- refactor(hosts)!: isolate optional capability families (db31333)
- fix(tabular): reuse checkbox component for selection (3543f3d)
- fix(tabular): make bulk selection controls tri-state (bd933af)
- fix(dom): preserve controlled field editing state (5e85e7e)
- feat(dom): coordinate tabular editing (3b14257)
- feat(dom): add tabular profile adapters (1c2fb05)
- fix(vue): preserve controlled IME composition (cdc6884)
- feat(api): expose cascade list entry points (832dfa6)
- feat(vue): add cascade list composition (bb6b431)
- feat(adapters): add cascade list projections (cef18fc)
- feat(meter-group): add host adapters (b3fece5)
- feat(progress): add exact task progress (c37253d)
- feat(meter): add exact read-only meter (2c21052)
- refactor(adapters)!: isolate optional virtual integrations (56f1f2d)
- fix(positioning): unify anchored overlay spacing (a07d0ce)
- chore(signatures): record picker anchor API (059d392)
- fix(positioning): preserve picker spacing and alignment (b509212)
- chore(signatures): record popup positioning API (1c730b1)
- feat(positioning): unify anchored popup engines (ee9b659)
- fix(positioning): keep floating layers attached on scroll (df0726d)
- fix(popover): align focus and modal contracts (fb49828)
- perf(dom): publish virtual scroll plans immediately (f9f8725)
- fix(toast): preserve controlled runtime state (2dfef60)

## 0.7.0

### Changes

- fix(dom): preserve virtual measurement failures (13d3cec)

## 0.6.0

### Changes

- fix(api): keep signature checks inside workspace boundary (15e5c85)
- feat(temporal): require explicit calendar reference dates (06fbb40)
- refactor(result)!: localize package error codes (ff18537)
- build(api): fingerprint every public package (5dee1c2)
- feat(dom): add virtualizer host adapter (68e29aa)

## 0.5.0

### Changes

- feat(calendar): expose complete year-view composition (acd820f)
- refactor(calendar)!: project temporal dates across hosts (905447b)
- fix(vue): prevent portalled popup scroll jumps (cf196fd)
- refactor(core)!: extract temporal semantics (f89c3e4)
- feat(core)!: publish incremental sequence patches (572b68b)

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

### Changes

- fix(release): validate built package artifacts (ff75428)
- fix(release): gate deployment on clean verification (7715121)

## 0.2.0

### Changes

- fix(release): allow fast-forward local main (f970e39)
- fix(release): correct repository and Node targets (b1e2294)
- feat(coordination)!: integrate host coordination primitives (b741804)
- docs(vue): sync generated API references (690b7c0)
- feat(core)!: add coordination primitives (cc94b34)
- docs(vue): document host provider defaults (34a0844)
- feat(vue): add host provider defaults (5e7d0cc)
- feat(dom): support RTL host direction (cbd32f7)
- docs(form): document root validation contracts (b47d8b9)
- feat(form)!: centralize validation lifecycle (599be73)
- feat(vue): export prop and event handler types (db24deb)
- feat(terminal): export callback function types (ab613c5)
- feat(dom): export callback function types (ee9b7dd)
- feat(core): export callback function types (b8055e0)
- docs(catalog): sync form and stepper contracts (8f6cd93)
- feat(stepper): export navigation actions (4954eb0)
- feat(form)!: manage submission lifecycle (0dea57d)
- feat(stepper): add previous and next actions (2a1b87c)
- refactor(accordion)!: remove deprecated policies option (818cc26)
- fix(text): preserve controlled IME composition (873dca7)
- fix(docs): unify temporal component styling (9eaa899)
- fix(docs): refine quantity field examples (63559f4)
- fix(dom): restore invalid numeric drafts on blur (6e1b48f)
- chore(docs): remove behavior and design tests (8f16004)
- refactor(docs): unify interactive component demos (2b773e8)
- refactor(docs): reuse Sectile controls in docs chrome (1842c76)
- feat(docs): render exact formatted example sources (4e336c8)
- feat(docs): generate complete component references (8f242d6)
- feat(tree-view): simplify selection and expansion state (89c732c)
- fix(vue): constrain window splitter panes (20955d4)
- fix(vue): stabilize reactive form fields (7edbb9c)
- fix(vue): preserve combobox IME composition (3cb6d49)
- fix(vue): make pin input OTP behavior opt in (b992746)
- fix(dom): preserve controlled pin input progression (8a770c7)
- chore(core): refresh form verification baselines (1a85adc)
- fix(vue): harden form control participation (0b0a469)
- fix(docs): sync text modifier examples (5975f9d)
- docs(form): add production form examples (4311844)
- feat(vue): support text model modifiers (99efa2e)
- feat(vue): integrate compound form controls (a8ba10c)
- feat(vue): integrate form value controls (010de3c)
- feat(vue): add form control participation (f539c8e)
- feat(dom): expose structured form submissions (8817317)
- feat(core): add structured form values (67da868)
- fix(verification): cover generated form contracts (cc8d663)
- feat(docs): document cross-host form coordination (0bd6a87)
- feat(terminal): add form coordination adapter (cbc3b84)
- feat(vue): add compound form coordination (13cd421)
- feat(dom): coordinate native forms (c9294b8)
- feat(core): add form coordination state machine (42f8147)
- chore(workstream): isolate local task state (206f3d1)
- docs(core): add executable component examples (ba2e891)
- refactor(core)!: split throwing and result constructors (ddb1499)
- fix(terminal): align temporal range scenarios (8aa9c7f)
- fix(terminal): clarify stepper and temporal interactions (1ec22da)
- fix(fields): recover temporal segment adjustments (b1ff64d)
- fix(docs): render terminal tabs as boxed panels (a4fd674)
- refactor(docs): consolidate anatomy into parts contracts (9f065a7)
- refactor(docs): simplify DOM example queries (fdcae3e)
- fix(pickers): stabilize year pages and current year state (0be4512)
- feat(terminal): complete interactive component examples (0356eaa)
- docs(navigation): simplify component entry points (16c643c)
- fix(pickers): align period picker state and navigation (0235217)
- docs(pickers): document period picker family (9924e64)
- feat(pickers): add period picker family (c2a3b40)
- docs(anatomy): align interactive inspection previews (e571e7e)
- docs(examples): replace generic component demos (a58cdbe)
- fix(controls): stabilize slider and spin interactions (f99fcc7)
- fix(calendar): reconnect cells after paging (7d6843d)
- fix(fields): support native temporal controls (c200bdf)
- fix(docs): require Vue code for every component example (734fcc9)
- docs(anatomy): stabilize menu preview layout (4e06be0)
- docs(examples): refine menu and dialog demonstrations (996a75c)
- docs(components): remove standalone secondary state examples (e9827ea)
- docs(navigation): regroup component sidebar (5b5c512)
- chore(playgrounds): remove standalone demo apps (71ff742)
- docs(packages): expand host integration guides (bc0ed2e)
- docs(ui): unify interactive previews and anatomy (868d52b)
- docs(components): generate complete component references (1d230eb)
- feat(terminal): add screen rendering primitives (8b6bdb2)
- fix(vue): restore client interaction behavior (32ec085)
- fix(vue): preserve composed part contracts (bb6c21b)
- fix(dom): expose composed parts and menu levels (ecbecc2)
- docs: expand interactive component catalog (497dcba)
- feat(playground): refine terminal component demos (c35476f)
- fix(terminal): align hierarchical menu keyboard navigation (72f3cb7)
- docs(checkbox): add complete interactive examples (539a154)
- docs: refine end-user documentation (efa20df)
- docs: add end-user documentation site (3d9c03e)
- feat(date-pickers): add week and year views (57f42d2)
- feat(color-picker): add model-aware visual controls (a15bad2)
- fix(vue): restore date-time picker calendars (45b524d)
- feat(overlays): add collision-aware floating positioning (b41ee19)
- chore: ignore local pnpm store (e13194c)
- fix(vue): consume semantics through DOM adapters (987ab09)
- feat(components): add color picker across hosts (d394951)
- feat(components): add cascade select across hosts (0d06b7a)
- feat(components): add timer across hosts (ee7582e)
- feat(components): add toast across hosts (b163e18)
- feat(components): add time range field across hosts (32150dc)
- feat(components): add date range field across hosts (8724d6f)
- feat(components): add editable across hosts (4d97c75)
- feat(components): add navigation menu across hosts (1d46c88)
- feat(components): add popover across hosts (7aa0cb4)
- feat(components): add toggle group across hosts (bac2f76)
- feat(playgrounds): expand Vue pagination examples (08434d4)
- feat(playgrounds): add complete DOM and Vue examples (53d5749)
- feat(vue): add complete headless component adapters (910df31)
- feat(dom): expose framework-ready component projections (5558250)
- feat(checkbox)!: align framework API with native hosts (2dc8fab)
- feat(vue): add headless checkbox package and playground (d002976)
- feat(dom): expose declarative checkbox projections (15373ee)
- fix(ci): omit empty directories from repository tree (18dca87)

## 0.1.0

### Minor Changes

- Publish the initial renderer-neutral core and DOM and terminal host adapters.

### Patch Changes

- Updated dependencies
  - @sectile/core@0.1.0
