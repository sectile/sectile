# Shared component styles

- There are three layers, each lighter than the one below in both palettes.
  `--opus-color-canvas` is the page, which `UIAppProvider` draws.
  `--opus-color-surface` is an area on it, such as a sidebar or a panel of a
  dashboard. `--opus-color-raised` is what stands on an area or floats over it: a
  card, a field, an outline button, a menu, a dialog. A sunken place, such as the
  ground of a segmented control or a stage, takes `--opus-color-surface-muted`,
  which is darker than the layer it lies in.
- `--opus-color-border` frames a control. `--opus-color-divider` frames a
  container and separates its content. A card on a page has
  `--opus-shadow-raised`, and what floats has `--opus-shadow-elevated`. A field and
  a button are flat, because their line already tells where they are.
- States are ink over whatever lies below, so they look the same on every layer:
  `--opus-color-surface-hover`, `--opus-color-surface-active` and
  `--opus-color-selected`, which has steps of its own for hover and press. A
  raised part covers what is below it and takes `--opus-color-raised-hover` and
  `-active`. Set the background and radius together on the element that draws the
  surface.
- Keyboard focus shows as an outline that stays inside its element, because
  whatever clips the element would also clip a ring around it. A control takes
  `--opus-focus-ring-offset`. A small mark or a thumb takes
  `--opus-focus-ring-mark-offset`, which puts the ring right inside its border: an
  empty one has the border in `--opus-color-focus` too, and a filled one a ring in
  `--opus-color-on-accent`. A layer in the element that reaches its edge covers an
  outline inside it. The frame of a table or a virtual collection takes the color
  of the focus instead, and a picture has its ring drawn over it. `check:styles`
  reports an outline of the width `--opus-focus-ring-width` that has no offset
  toward the inside. A press shows no ring, so code that gives the focus after a
  press passes `focusVisible: false`.
- The accent tells where the reader is: the current place of a sidebar, a menu, a
  navigation and a row of pages has `--opus-color-accent-soft` with
  `--opus-color-accent-ink`, and the text of the chosen tab has that ink. It also
  marks a value that is checked: a checkbox, a radio, a switch, a chosen card, the
  chosen day of a calendar. A row that is chosen in a list or a tree, a branch
  that is open and an item of a sidebar that holds the current place are neutral,
  and so is the title of a group. `check:styles` reports
  a current place with the neutral ground. In a row of tabs or segments the others
  have the muted text color. An outline button that is pressed has the accent line
  and the tint of a chosen card, and one with a tone of its own the line of that
  tone.
- A large area is quiet. The filled part of a slider, which can be as wide as the
  page, has the tint of the accent, and the line of its thumb tells the value. A
  switch that is off has a pale track with a small, dark thumb, which has a
  contrast of 3:1 and grows as the switch turns on. A thumb with an icon has one
  size.
- A line is as light as its use allows. A neutral outline button has the line of a
  field. A fill that holds its mark or its thumb draws no line, because the mark
  tells the state on it: a checked box, the track of a switch, the filled part of
  a slider, the current step. A progress bar and a meter hold no mark, so their
  fill has a faint edge for a bright accent. A reader who asks for more contrast
  gets the full line of a progress bar, a meter and the track of a switch.
- Inline SVG icons in a control use the size the component sets. To change an
  icon, pass a component that renders the SVG. The status, clear, and move icons
  in a TagsInput chip follow the chip's font size.
- Select, Combobox, TreeSelect, CascadeSelect, and Listbox share one row style,
  and so do both columns of an `inline` CascadeSelect. A committed value shows a
  check on the right. TreeSelect shows expansion by the direction of the branch
  arrow. The row background marks hover, press, and keyboard highlight on
  unselected items.
- A frame defines its border and padding in one place. `--opus-inset-distance` is
  the border plus the padding. A square action uses `--opus-inset-size` on both
  axes and `--opus-inset-radius` for its corners, which is the frame radius minus
  `--opus-inset-distance`. Nested frames and selection lists follow the same
  relation.
- The two ends of a control have one rule, which `control-edge.css` states. An
  end is a square as high as the control. An icon or a button stands in the
  middle of it and the text starts where it ends, so an icon is as far from the
  end as from the top, and a button in its place does not move it. A text at an
  end, such as a unit, keeps the space of a text.
- Every field with a frame takes `icon` and `trailingIcon`, which are only
  drawn, and `#leading` and `#trailing` for a button or anything else, which
  replace the icon of their end. A PinInput, which has a box for each character,
  and a SpinButton, which has a button of its own at each end, do not. A
  `UIIconButton` in a slot takes the size and
  the corners of its place. From the text outward, the end holds the clear
  button, what the application gives, and the button of the control itself, such
  as the one that opens its list. The clear button stands closest to the text
  because it keeps its place while it is hidden. A control with its input in a
  frame puts `UIControlEdge` in that frame. A control that is its own frame, such
  as the button of a Select, lies under `UIControlEdges`, which leaves the parts
  their room. A button with an icon takes the same distance through
  `--opus-control-edge-space`. `tests/control.size.test.mjs` and
  `tests/form.control-list.test.mjs` report a control that takes one of these
  names and is not measured, and the browser check compares the distances at
  every size and density. A row of a menu or a list, a CommandPalette and the
  header of a Disclosure have lines of their own and are not such a control.
- `--opus-frame-padding` and `--opus-frame-border-width` are the theme's frame,
  and only a theme sets them; `check:styles` reports a component that does. They
  reach everything inside a panel, so a component whose frame differs states
  `--opus-own-frame-padding`, `--opus-own-frame-border-width` or
  `--opus-own-frame-radius` on that frame. Those three are not inherited, so a
  control in a dialog or a popup looks like the same control in the page.
- A control whose content changes lays out against the width its parent gives
  it. Compare the box dimensions before and after editing and before and after a
  step change, with short values, long values, and a narrow viewport.
- A field for a text and a field that picks from a list, which are the text
  fields, TagsInput, Select, Combobox, TreeSelect and CascadeSelect, fill their
  place, so the fields of a form have one edge. In a row a picker is as wide as
  its content and gives way to what stands beside it. `field-control.css` states
  this once for the four pickers. A field for a number, a date or a time is as
  wide as its value.
- Every field with a frame takes `variant`, which is `outline` or `soft`. The
  frame reads its line from `--opus-field-border` and its ground from
  `--opus-field-surface`, which the look sets in `field-control.css` and a state
  replaces. `tests/form.control-list.test.mjs` tells which controls are such a
  field, and the browser check draws each in both looks, with a refusal too.
- A field that is the first row of a larger frame has no frame of its own. A
  CommandPalette is one frame with three rows, the search field, the results and
  the footer, with a divider between them. The caret shows the focus of the
  field in a dialog, where it is the only text field, and the frame shows it in a
  page. The dialog shows no title, because the empty field already tells what it
  searches. The search icon, the group labels and the rows start at one line. A
  description stands beside its label and moves below it where both do not fit.
  Where a finger is the main pointer nothing tells about keys, and on a phone the
  close button stands at the end of the search row. The browser check measures
  these lines.
- A control with a preferred width keeps it wherever there is room and takes a
  narrower width from its container, a grid track of `auto` and an element that
  an application puts around it included. A control that stacks its parts states
  the width as `--opus-preferred-width`, less its padding and border in
  `--opus-preferred-frame`, and joins the rule for it in `tokens.css`. That rule
  makes a grid whose first column asks for the width and shrinks to nothing. A
  control with columns of its own is contained and states
  `contain-intrinsic-inline-size: min(W, 100cqi)` with
  `inline-size: min(var(--opus-available-inline-size), W)`. A plain width widens
  the track, which `check:styles` reports. An application gives such a control
  another width with `inline-size`. A native text input in a frame has
  `inline-size: 100%`, which removes its own minimum width.
- A container with a slot states its column as `minmax(0, 1fr)`, so its content
  takes the width of the container instead of widening it. A row of actions
  wraps, and an action wider than the row narrows to it.
- The `size` of a control sets its height, its text and its icons together. One
  row of the control is as high as `--opus-control-size-height`, including the
  rows of a list drawn in place and both orientations of a group; a horizontal
  Stepper is taller because its label stands under the number. Padding that
  would exceed the height gives way while the text is one line.
- There are five sizes and one default, `md`. The density of the theme says how
  high they are, and sets the spaces, the corners and the four text sizes with
  them. A density applies to a scope, so a compact sidebar can stand beside a
  spacious page. When a finger is the main pointer, every density takes the heights
  of the spacious one, whose `md` is the 44px that WCAG 2.5.5 asks of a target.

  | Density | `xs`, `sm`, `md`, `lg`, `xl` | Caption, body, title, heading | Corners |
  | --- | --- | --- | --- |
  | `compact` | 24, 26, 28, 32, 40px | 12, 14, 16, 20px | 6, 8, 10, 10, 10px |
  | `comfortable`, the default | 24, 32, 36, 40, 48px | 12, 14, 16, 20px | 8, 10, 12, 12, 12px |
  | `spacious` | 28, 36, 44, 52, 60px | 14, 16, 20, 28px | 10, 12, 16, 16, 16px |

- `tokens.css` states what a size sets, and the default once, at the root of the
  theme. A style therefore reads `--opus-control-size-height`, `-font`, `-radius`
  and `-padding-*` without a fallback, which would be a second default, and takes
  a height from `--opus-control-height-*` instead of writing it out.
  `check:styles` reports both, and a text size that is written out. A component
  passes its `size` to `controlRecipe({ size })` even where it is undefined.
  `--opus-control-size-icon` may have a fallback, because an icon also stands
  outside a control.
- Every exported control with a `size` has an entry in
  `tests/browser/sized-controls.mjs`, which the browser check measures at each
  size and without one, for the height, how much of it shows, the corners, the
  first edge and the ground. `tests/control.size.test.mjs` compares the entries with the published
  types. `Editable` alone has no default: without a size it is part of the text
  around it. The `size` of a Sheet is its width. A `density` on a table or a
  description list is that of the theme for this part alone. A SpinButton with
  `layout="field"` is higher than its size, because each of its two stacked
  buttons is at least 24px high.
- One size has one corner, which is about a third of its height. What stands in a frame has the corner of the frame
  less the distance to it, which is `--opus-inset-radius`. A button with an icon
  alone has the corner of its size, in the corner of a panel too, and only
  `shape="circle"` is round. A frame that holds rows, such as a list, a tree or a
  picture of a carousel, has the corner of the large sizes at every size.
- A control without a frame has no padding and no ground, and its first mark
  stands at the edge of its box, so a checkbox and a rating line up with the text
  above them.
- What a control shows fills the height of its size, so that all controls of a
  row look equally high. Only a box, a ring or a number beside a text is as large
  as its icon. A thumb, or the chosen one of a row, moves on a ground of the full
  height in a Switch, a Slider, a ToggleGroup and the tray of soft Tabs. It is 3px
  from the edge of that ground at every size and density, and its corners have the
  same center. `tokens.css` states this distance once for all of them, and the
  browser check measures it. The inset of a frame grows with the density instead,
  because a button stands in it. The filled part of a Slider holds the thumb, as
  the track of a Switch that is on does. A Slider with `variant="outline"` has the
  frame of a field with a thin rail in it, and its thumb keeps its size and its way.
  The browser check compares the tallest ground or frame that shows with the height
  of the size.
- A choice in a card, `variant="card"` of a RadioGroup or a Switch, holds a setting
  and is no control in a row. It is higher than its size, because it has one inset
  on all four sides, which the size and the density give. The track of a Switch
  in it has the height of a button in a frame and keeps that inset too. The browser
  check measures the four sides at every size and density.
- A row of settings, `layout="row"` of a FormField, has the control beside its
  text wherever both fit, and below it where they do not. A text asks for its own
  width and for 12rem at most, so rows of a few words have one arrangement and a
  long text wraps beside a small control. The browser check draws three such rows
  in three widths.
- A control draws no line of its own beside its row, because it would not line up
  with the others then. A Slider and a MultiThumbSlider show no text of their
  values: a thumb tells its value to assistive technology, and the application
  shows the values of the model where it has room.
- An input never raises its control. A finger gets a text of at least 16px, and
  Firefox gives an input no line lower than its font asks for, so the line of a
  small input can be higher than the inside of its frame. An input that is its
  own frame has no padding above and below, and one inside a frame takes
  `margin-block: var(--opus-inset-line-margin)`, which lets the line reach into
  the padding of the frame. The browser check measures the sizes with a finger
  too.
- The text of a control, and the label, the description and the message around it,
  have the font and the text color of the theme, which `native-controls.css`
  states once. A part with another color states its own. The theme names three
  weights. `--opus-font-weight-regular` is for text, descriptions and the rows of a
  list, a tree and a menu, `-medium` for values, labels, actions and the places of
  the first level in a sidebar, and `-semibold` for titles, a chosen row and the
  current place. A tab, a segment and
  an entry of a bar keep the medium one when they are chosen, because a wider text
  would move the others. A row of checkboxes in the popup of a table keeps the
  regular one, because most of them are checked. An element that states a size
  starts with the medium one. `check:styles` reports a weight that is written out,
  and the browser check a text that has the font, a weight or the color of the page
  and a row with the weight of a value.
- A text has one of four roles. `--opus-font-size-caption` stands beside the text,
  `-body` is the text and the controls, `-title` names a container and `-heading`
  a page. Only `xs` controls take the caption, and only `xl` ones the title.
- The inset of a container is `--opus-panel-padding`, for a card, a dialog, a
  drawer, a popover and a panel of a dashboard alike, and its corner
  `--opus-panel-radius`. A place without a frame has no inset: the panel of tabs
  has a distance to its bar only, so its content starts and ends in line with the
  bar and with what stands around the tabs.
- `class` and `style` of an application land on the outermost element of a
  control, together with the scope of the application's own styles. A component
  with several roots, or one that draws its popup beside it, passes
  `outerAttrs(attrs)` from `control.attributes.ts` to that element and
  `innerAttrs(attrs)` to the input. The trigger stands for a menu that opens as a
  popup. `tests/form.control-list.test.mjs` checks all controls.
- A text that has one line and too little room shows an ellipsis through
  `UIOverflowText`. The ellipsis goes as soon as the pointer or the keyboard focus
  comes, and the line slides to its end after the delay; without motion a panel
  shows the whole text. A table does the same for its cells with one connection
  (`tabular.connection.ts`). A name that a person has to read before acting, such
  as the label of a field or an option, wraps instead, because a finger reveals
  nothing. `check:styles` reports an ellipsis anywhere else, and the browser check
  points at every place that cuts a text.
- An action inside a control, such as one that clears it, takes its size from the
  frame. A small action of a surface, such as the close button of a Dialog,
  states `sm`.
- The rows of a menu, a select, a combobox, a tree select and a cascade select
  take the `size` of their control, in a popup, in a submenu and in place. The
  list states the size and its rows inherit `--opus-option-row-height` and
  `--opus-option-row-font`.
- A popup is as high as `--opus-popup-max-height`, which is the room beside its
  anchor. A menu uses all of it, because a person has to see every command. A
  list of options stops at 18rem and scrolls.
- A menu or a listbox that is part of the page is as wide as its content where
  there is room, and its rows shorten their text only where there is none.
- A scrollbar takes its room from the padding of the surface it scrolls. The
  body of a Dialog, Drawer, Sheet or Popover, a sidebar, an inspector and a panel
  of a dashboard have the same inset on both sides and keep their width when they
  start to scroll. `useScrollGutter()` measures the scrollbar of the platform into
  `--opus-scroll-gutter`, which is 0 for one that lies over the content. The rows
  of a long select make room for the scrollbar instead. A ScrollArea of an
  application keeps that room free at all times. It has the frame of a container,
  and `:framed="false"` leaves it out where the area fills a panel that has one.
- Interactions with the same role share an effect, duration, and easing.
  Disclosure, Accordion, TreeView, CheckboxTree, and TreeSelect use one height
  transition and its motion tokens to expand and collapse. Reversing direction
  mid-animation continues from the current height. Collapsing content leaves
  keyboard and accessibility navigation at once, and with reduced motion the
  state applies immediately.
- Dialog, Drawer and Sheet show a close button unless `showClose` is false; an
  inline one never does, because it cannot be closed. A Popover shows it by
  default only while it is modal or a sheet. A Sheet that a swipe closes shows
  a handle, unless its content places one. A calendar's sheet shows neither: a
  press outside closes it, and its close button is there for assistive
  technology only. With `closeOnInteractOutside` off, offer another way to close it.
- Overlays with `sheet` become a sheet up to the `screens.narrow` width of
  `UIAppProvider`, `36rem` by default. A date field's calendar does so unless
  `sheet` is `false`. With `showClose` set to `false`, the sheet
  has no close button either, so offer another way to close it.
- Overlay styles select on `data-placement`. A surface paints at
  `--opus-layer-floating` plus twice its `--sectile-layer-order` plus one, and its
  backdrop one below. Toasts paint at `--opus-layer-floating` plus four.
- Dialog places a default close button at the top right and scrolls its body
  separately. In both Dialog and AlertDialog, `#actions` sits at the bottom
  right and `#footer-leading` at the bottom left. AlertDialog provides its cancel
  and confirm buttons together in `#actions`.
- In a browser, compare the bounding boxes of a frame and the elements inside
  it. For Slider, check the three edges next to the thumb at both ends; for
  TagsInput, both sides of the move and remove buttons; for menus, the position
  of the input and panel and the corners of the panel and its first row.

Read-only and disabled inputs and the initial state of expanding regions follow
[input states and motion](./input-states-and-motion.md).

## Shared styles for custom components

1. Connect template slots to the `button`, `field`, `selection-panel`,
   `choice-row`, and `overlay-surface` roles with `defineStyleRecipe`.
2. Bind the recipe attributes to the DOM elements with `v-bind`, and import
   `@sectile/opus/styles.css`.
3. Build a component's own layout from local slots and `styleTokens`.

| Root | States |
| --- | --- |
| Button | `disabled`, `readonly`, `pending`, `selected` |
| Field | `disabled`, `readonly`, `invalid`, `open` |
| Choice row | `disabled`, `readonly`, `selected`, `highlighted` |

The component that decides a state passes the same value to the recipe, the
native attribute, and the ARIA attribute. Overlay behavior owns visibility and
focus.

Library hover and press styles use `:not(:--opus-feedback-suppressed)` to treat
selected, disabled, read-only, and pending states alike. The build turns this
selector into standard CSS that covers the native attributes and Sectile's state
attributes. For a new control, check selected with hover, selected with keyboard
focus, and selected with disabled.

The `opus.base` layer of `@sectile/opus/styles.css` sets the application-wide box
model, form font inheritance, document margins, and the native disabled cursor.
Component styles normalize the native defaults of their own controls. Declare
pointer-only hover inside `@media (hover: hover)` and style keyboard focus
separately.

Applications check their styles with `@sectile/opus/style-check` from the
installed package. Include Vue SFC and CSS paths in its input. When it reports a
problem, move the rule at the reported file and line into a role variant or a
local slot. Check colors and sizes that depend on real state or on a portal in
that DOM.

The documentation renders pages and interaction comparisons from the same
package build. The package provides the default appearance of shared components
and their hover, press, selected, and focus states. Documentation styles cover
only the prose, slot content, and example layout the documentation writes.
Documentation examples change the public theme through `defineTheme` and
`ThemeProvider`. After changing component sources or CSS, rebuild Opus
(`pnpm build` in `packages/opus`) so the documentation picks up the change.

`defineTheme` and `ThemeProvider` set color and density per scope. A portal uses
the settings of its nearest theme scope.

Theme tokens are nested groups (`color`, `fontSize`, `radius`, `space`, `control`,
`frame`, `shadow`); the CSS variables keep their flat `--opus-*` names. A color
role is a base (`accent`, `success`, `warning`, `danger`, `text`, `surface`) whose
steps (`hover`, `active`, `soft`, `on`, `muted`, `border` and so on) derive from it
with `color-mix()` and are declared again on every theme scope, so a scope that
changes a base recomputes its steps. A step given in the theme wins over the
derivation, and a nested theme that changes a base also leaves the steps of the
enclosing theme behind. The foreground on a filled role (`on`) is a plain value, not
computed.

A color can be good as a fill and unreadable as text: a bright yellow is one. So
`accent`, `success`, `warning` and `danger` each have a color per use. The base,
`hover`, `active` and the `soft` steps fill, `ink` is what is read, `line` is an edge
or a mark that stands alone, and `on` lies on the fill. `ink` follows the base and
`line` follows `ink` until a theme states them. The style check rejects a role fill
used as text or as an edge, and a filled area with neither `on` text nor a `line`
edge. `styleColorPairs` in `style-roles.ts` lists the colors that lie on one another;
a new combination in the CSS adds its pair there, and a test measures all of them.
`measureThemeContrast` measures any theme.

`createTheme` makes a theme from one color with the same pairs. Its second argument is
a definition as `defineTheme` takes it. A value written there is never changed; it is
a ground for the derived ones, and a palette with a dark surface is solved as a dark
one. A value that cannot be read outside the page, such as a variable or a translucent
color, is kept, and the derived colors count with the default in its place.
`explainTheme` takes the same arguments and tells why a fill moved. These functions
hold the color math, so `defineTheme` and `ThemeProvider` do not import them.

Color schemes are `light`, `dark` and `system`, and `system` is the default. The
generated token stylesheet keeps the dark base colors in `style-metadata.ts`
beside the light ones and applies them by `data-opus-color-scheme` or, for
`system`, by `prefers-color-scheme`; it does not use `light-dark()`, which is above
the stylesheet's browser target and is not understood by canvas drawing. The same
rules set `--opus-when-light` and `--opus-when-dark`, of which one is empty and the
other invalid. A theme with `darkTokens` writes both of its values in one variable
behind these two, so it follows the palette without a script. A chart
rereads its colors when its scope, the system preference or `useColorScheme`
changes.

A page takes another theme or palette at once. A text color is inherited, so with
the fades of the controls each element would start again as long as the one around
it still fades, and a deep page would take seconds. `holdFades` in
`color-scheme.runtime.ts` therefore takes the colors out of
`--opus-transition-feedback` for the frame of the change, which `useColorScheme`,
the preference of the system and `ThemeProvider` do. A style that fades a color uses
that token, or the change does not reach it. A part that moves goes on.

Icons that Opus draws itself are components from `components/shared/icons.ts`, one
export per purpose, and read replacements from `UIAppProvider`'s `icons`. Components
do not import `@lucide/vue` directly. Shared motion handles the position and
size of an open overlay, and a surface composed by hand uses
`OverlayMotionSurface`.

Motion has one switch: `--opus-motion-standard`. Setting it and `--opus-motion-fast`
to `0s` stops every Opus animation, transition and smooth scroll, and the
operating system's reduced-motion preference does the same by zeroing both in the
stylesheet. A transition or animation takes its length from them. A length written
in a stylesheet is a multiple of `--opus-motion-standard`, in milliseconds at its
default of 220ms, as in `calc(var(--opus-motion-standard) * 900 / 220)`; the style
check rejects a fixed length. Code that animates reads the switch with
`isMotionEnabled` from `styles/css-duration.ts` when the motion starts, never in a
frame loop. At `0s` an indicator shows its still form from its base rule. A
zero-length animation that fills `forwards` ends in its last keyframe, so a
confirmation that fades out must not run it: the copy and export outcomes read the
switch when they appear and mark themselves `data-still`, and then stay. A table
reads it when it connects and when the reader's preference changes, marks its root
`data-still`, and the saved outline of a cell stays. A countdown, a hold time and a debounce are not
motion. Because the multiples follow the token, slowing `--opus-motion-standard`
slows the indicators and fades with it.

`--opus-ease-out` is the default easing. `--opus-ease-spring` passes its end by about
4% and returns, and marks something arriving at its resting place: a drawer, a side
sheet, a toast and a switch thumb. Leaving uses `--opus-ease-out`, and so does the
opening of a sheet flush with the top or bottom of the screen, which would otherwise show
a gap there. Such a sheet leaves without fading and gathers speed, so its move stays in view.

A mark that Opus measures, such as the rule of tabs or the thumb of a segmented control,
slides only to a new selection. When the selected part moves for
another reason, as when a dialog shows it, the container gets narrower or a label grows,
the mark is in its new place in the same frame. The measuring component sets
`data-animated` for a selection, and the stylesheet has the transition on that attribute.
The slides of a carousel keep to this too.

The browser scrolls the slides of a carousel, for a finger, a trackpad, a button and the
rotation alike. The slides fill the width of their place, or are as wide as `slideWidth`
says, and then the next one shows its edge. Slides that are nothing but a picture stand in
one frame with the corner of the large sizes, and the marks stand on the picture; else the
marks stand below. The buttons show for a pointer over the carousel and for the focus. On a
touch screen the marks or the edge of the next slide tell that there are more, and the
buttons show only where neither does. A container that fits its content gives a carousel
`20rem`, and not the width of all its slides.

A calendar grid that shows an earlier or later week, month, year or list of years turns its
page: the old one slides out and the new one follows it from that side, whichever input moved
it, while the names of the weekdays stay (`calendar-page.motion.ts`). The new page is there at
once and can be pressed during the motion, because a copy without input shows the old one. The list of years is a view of its
calendar: a press beside it inside the calendar keeps it open.

`paging="scroll"` on a calendar of days replaces the pages with a list of months of the
same height. Every week is as high as the cell ratio makes it, so taller content of a day
is cut off; give the days more room with `--opus-calendar-cell-ratio`. The names of the
weekdays stay, the title follows the month at the top, and there are no page buttons. The
list renders the months in view, one on each side and the month of the highlighted day.
The years and months behind the title scroll in the same way, without page buttons.
A date field takes `paging` for the calendar it opens. In a popover the list is as high as a
page. In a sheet it takes the height the sheet has left, so the sheet keeps one height in
every view and nothing else scrolls; a sheet without room for a few weeks scrolls as a whole.
A field opens at the selected day and draws no month while it is closed.

A date-time field shows the calendar and the columns of time together in a popup beside it.
Its sheet shows one of them at a time (`date-time-popup.ts`): the calendar, over a button for
each time with its value, or the columns of one time in the place of the calendar, under a
title with its date. The title and the marked button lead back to the calendar, and in a range
the other button shows the other time. The calendar gives both views their height and is made
invisible rather than removed, so a list keeps its place. The columns are drawn only while they
are shown. A sheet opens at its calendar.

<kbd>Escape</kbd> goes back one step before it closes a field, with pages and with a list: from
the time to the calendar, from the years to the months and from the months to the days.

Printing takes the light palette whatever the page shows, lets scroll areas,
dashboard panels and tables print all their content, and leaves out toasts, tooltips and overlay feedback. A
windowed list or table holds only the rows near its scroll position, so it prints as
the reader sees it; an application that prints one renders it without the window.

A field that refuses what was typed or pasted, such as a full tags input, does not
draw a message for it. A text that is already in the field stays in view and can
still be deleted. The field calls `useNudge` from `components/shared/nudge.ts` and
spreads the returned `attributes` onto the element that moves. The shared
`[data-opus-nudge]` rule in `styles/interaction.css` nudges the element sideways and
flashes its border, and with reduced motion keeps only the flash.

## Clearing values

A field that supports `clearable` has a button that empties its current value,
and `clear-label` gives that button its accessible name. Combobox and TreeSelect
clear the selection and the search text together. The button returns the field
to its empty value through the same model update path as any other change.
Deleting the whole text of a Combobox clears its selection too, with or without
the button.

| Empty value | Components |
| --- | --- |
| `null` | Select, Combobox, CascadeSelect, TreeSelect with one choice, NumberField, QuantityField, TelField, date and time fields, and popup pickers |
| `[]` | TreeSelect with several choices, FileInput |
| `""` | TextField, EmailField, URLField, SearchField (clearable by default) |

The clear button uses the control's default border and background. It is the
first thing after the text, in front of what the application puts at that end
and of the button that opens a picker. A custom trigger without a default layout
can compose `UIFieldClear`.

FileInput shows its clear button by default, which `:clearable="false"` hides.
The button stands in the picker that holds the value: at the end of the field, in
the corner of the card, and in the head of the list below a custom picker. The
field (`variant="field"`) is the same for one file and for several. With
`multiple` it holds the number of files, and the list below names them, each
with a button that removes it. Only the picker has a frame. The files are plain
lines in the columns of the picker, so all of these buttons stand in one column.

TagsInput removes each tag from its own chip. Checkbox and toggle groups change
the selection from each item. When a selection list or calendar needs an empty
value, give it an action with a clear meaning, such as "No selection" or "Remove
date limit". Resetting a form returns each control to its default value.

Checkbox and Switch clear themselves. The models of Slider, SpinButton, and
ColorPicker always hold a value. Transfer changes its assignment with the move
buttons between its lists.
