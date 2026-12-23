# One overlay model

Accepted on 2026-12-23. It applies to every dialog, drawer, popover, tooltip, select, menu and picker in `@sectile/dom`, `@sectile/vue` and `@sectile/opus`. The rules users see, with their exceptions, are the table in [Overlays](../guides/overlays.md#the-rules-and-where-they-do-not-apply). Check a new family against that table: a difference that is not listed there is a defect.

## Context

The layer stack, modal effects and position engine were shared, but the code above them was not. Two DOM hosts, two Vue coordinators and two ways of reporting why something closed had grown apart, and position options were copied in about seven places. A portaled select or popover opened from a modal dialog could not be used, because the dialog made it inert.

## Decision

An overlay owns its open state, layer, dismissal, focus, modality and presence. Placement is a separate value: free, edge or anchored. A dialog, a drawer and a popover are the same overlay with different placements, so a placement can change while the overlay is open.

### One host, split into capabilities

The DOM host is a small core. Modality, opening focus, focus return, focus leaving, placement and swipe are separate modules, and each family passes the ones it needs. The core imports none of them, so a tooltip carries no modality and a dialog no position engine. One class with every feature would have added up to 5.5 kB gzip to select before removing anything. What each step cost is in [Overlay host consumer cost](overlay-host-bundle-cost.md).

### A sheet contract for each layer

- DOM has `syncPlacement`. It reads no screen width.
- Vue has the boolean `sheet`, the current answer from the application.
- Opus has the boolean `sheet`, meaning "on narrow screens", with one width for the whole application in `UIAppProvider`.

A condition passed through all three layers, as a function or a media query, was considered. Every layer would have had to handle server rendering and listeners for a decision only the application or Opus can make.

Swipe comes with the Handle part. Every root would otherwise carry about 2.0 kB gzip for a gesture that most applications do not use.

### Anchor visibility stays in DOM

It needs a viewport, clipping ancestors and focus, and only DOM has them. Core admits a primitive when two independent domains need it, and Terminal does not. Core does own hidden layers: Escape, a press outside and modality skip a layer that is hidden.

### Submenus are not layers

A submenu renders inside its root menu and opens and closes with it. One layer already covers the whole menu for isolation, Escape and a press outside. A layer for each submenu would add ordering without a use.

### One request before every change

`openChangeRequest` replaces `closeRequest` and `interactOutside`. It covers opening and closing, names the reason and can be cancelled, so refusing to close needs no option of its own.

## Consequences

- Popups in Opus render in a portal by default, and a server-rendered application inserts the teleport output.
- An application that stacks its own layers uses `--sectile-layer-order`. `--opus-overlay-layer-offset` is gone.
- CSS `@media` rules in components do not follow the `screens` setting.
- Combobox and Tree Select have no sheet, because their text input must stay usable outside the popup.
- The families that gained the common behavior grew. The cost record lists each one.
