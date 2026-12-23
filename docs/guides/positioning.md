# Floating positioning

Sectile positions anchored popup content at runtime. Component CSS owns appearance and size; it does not need `position`, `top`, `right`, `bottom`, `left`, or transform-based placement.

The popup reports the resolved `data-side` and `data-align`, so collision flips remain visible rather than inferred.

## Shared contract

- `side` and `align` request the preferred placement.
- `sideOffset` controls the gap from the anchor.
- `collisionBoundary` and `collisionPadding` define the space available for collision handling.
- `avoidCollisions` supplies the default for both `flip` and `shift`. Each explicit policy overrides that default independently.
- `arrowPadding` keeps the arrow away from content edges. It is never less than the popup's corner radius, so the arrow stays on a straight edge. When the arrow can no longer point at the anchor, it carries `data-off-anchor="true"`; style that state to hide it.
- `strategy` selects `absolute` or `fixed` positioning.
- `tracking` uses event-driven updates by default or continuous animation-frame tracking when required.
- `whenAnchorHidden` decides what Popover, Menu Button, Context Menu, Select, Cascade Select, Combobox, Tree Select, the date and time pickers and Tooltip do once their anchor cannot be seen: `keep` leaves them in place, `hide` hides them until it returns and `close` asks to close. Tooltip defaults to `close` and the others to `hide`. A modal popover, a popup holding visible keyboard or text focus, and one with a modal opened from it stay shown. Focus in the input of a Combobox or Tree Select is outside the popup, so the popup hides with the input. Only `keep` can take the native CSS anchor route. While `hide` holds it, the content carries `data-anchor-concealed`; to fade it, transition `visibility` together with `opacity` on that state.
- `anchorTo="caret"` places a Combobox list at the text caret. The list stays at the edge of the input while the caret is scrolled out of it.
- `position=false` disables the engine and leaves placement to normal application layout.

The same contract applies to Popover, Tooltip, Select, Combobox, Cascade Select, Tree Select, Menu Button, and the date and time picker roots. A picker starts at the edge of its field unless `align` says otherwise. Menu submenus use the same engine with their parent item as the anchor.

An inline floating surface can use `absolute` or `fixed` positioning within an axis-aligned, positively scaled containing block. The engine converts the resolved placement into the containing block's CSS coordinates. Use a portal outside the transform for rotation, reflection, or perspective.

While a popup is shown [as a sheet](overlays.md#show-an-overlay-as-a-sheet), these options have no effect.

## Move an open popup to another anchor

Bind `anchor` on `PopoverRoot` or `TooltipRoot` to the current element. When you switch between connected anchors while the popup stays open, the placed content keeps its last position until the next placement is applied.

Use `@anchor-positioned` to read the updated bounds of the same Content element. The event delivers the new anchor element once per completed switch while open. Rapid changes can supersede a pending switch, and closing discards any pending notification.

## Open a context menu at a rectangle

On an uncontrolled `ContextMenuRoot`, call `openAt({ anchorRect, restoreFocusTarget })` through the root's template ref. The DOM connection exposes the same method. It opens a closed menu and returns `true` when the menu opens.

Pass a rectangle in viewport CSS pixels, such as the result of `getBoundingClientRect()`. A rectangle with zero width and height anchors the menu at a point. Omit `anchorRect` to position the menu at its trigger.

For a controlled Vue menu, pass the descriptor as `:opening` in the same update that sets `:open` to `true`. For a controlled DOM connection, call `syncControlledValue(true, opening)`. Omitting `opening` accepts a pending right-click or keyboard request. Pass `null` to discard that request and use the trigger when opening.

After Escape or item activation closes this opening, focus returns to `restoreFocusTarget` if available, then falls back to the trigger. Closing the menu clears the opening descriptor held by the menu.

## Which side is chosen

With `flip` and `shift` enabled, the popup stays on the requested side while it fits in that direction; overflow along the other axis is shifted back inside. Otherwise it moves to the opposite side under the same rule. When neither fits, the side among all four with the least overflow is used. With `shift` disabled, overflow on both axes counts from the first candidate.

## Keep a dropdown below its anchor

Set `flip` to `false` and `shift` to `true` to keep the requested side while moving the popup along the other axis when space is tight. For `side="bottom"`, the popup keeps its vertical gap and can move horizontally within the boundary.

```vue
<script setup lang="ts">
import { PopoverRoot, PopoverTrigger, PopoverContent } from '@sectile/vue/popover';
</script>

<template>
  <PopoverRoot label="Account actions" side="bottom" align="start" :flip="false" :shift="true">
    <PopoverTrigger>Account</PopoverTrigger>
    <PopoverContent class="account-actions">
      <a href="/account">Account settings</a>
    </PopoverContent>
  </PopoverRoot>
</template>
```

Omitted policies inherit `avoidCollisions`, which defaults to `true`.

| Options | Flip | Shift |
| --- | --- | --- |
| All omitted | Enabled | Enabled |
| `avoidCollisions: false` | Disabled | Disabled |
| `flip: false, shift: true` | Disabled | Enabled |
| `avoidCollisions: false, flip: true` | Enabled | Disabled |

## Alignment and content size

Alignment follows the physical cross axis. For top/bottom placement, `start` aligns the left edges and `end` aligns the right edges. For left/right placement, they align the top and bottom edges respectively. `center` aligns the centers. These meanings stay the same in RTL layouts.

Apply available-size limits to the positioned Content part. Its dimensions can then bound an application-owned scroll region:

```css
.account-actions {
  max-width: var(--sectile-position-available-width);
  max-height: var(--sectile-position-available-height);
  overflow: auto;
}
```

Shifting preserves the anchor gap; it does not resize the content. A locked side can have no available height or width. The application owns content sizing, scrolling and the layout used when that space is insufficient.
