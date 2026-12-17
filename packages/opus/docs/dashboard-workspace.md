# Dashboard and Workspace

Dashboard lays out global navigation and lists. Workspace lays out a work area
and its editing tools.

| Area | Opus | The application |
| --- | --- | --- |
| Dashboard | Layout of navigation, header, body, and detail regions, and responsive navigation | Project list, search and sorting, favorites and archive, project creation and permissions |
| Workspace | Tool rail, work area, property panel, status region, and scrolling | Open documents, object selection, editing tools, undo, save and export |
| Properties | Item and value layout of `UIDescriptionList`, and input slots | Units, constraints, initial values, and change handling |
| Canvas | Placement, panning, zooming, and fitting of the artwork in `UICanvasViewport` | Artwork size, coordinate units, per-document view state, pointer policy |
| Rulers | Single-axis scale of `UIRuler`, and the two rulers and grid of the canvas | Coordinates, units, and intervals to show |

## Connecting the layout

- Put the application's global navigation in the outer sidebar, and navigation
  within the page in the `sidebar` slot of `UIDashboardPanel`.
- Bind the open documents and the selected ID to the `items` and `v-model` of
  `UITabs reorderable`. Put the editor in `#panel`, the new-tab button in
  `#end`, and a close button in `#tab-end`.
- Apply the ID order received from `@reorder-request`. Tabs do not close
  themselves: the close button's handler applies the application's save and
  close policy and chooses the next selected tab.
- Pass the artwork's `width` and `height` to `UICanvasViewport` and place the
  content in its slot. For rulers, set the unit and per-axis options in
  `rulers`. To keep zoom and position per tab, bind `v-model:view` to the
  document state.

## Choosing a component

| To show | Use |
| --- | --- |
| A scale on one axis | `<UIRuler :end="100" unit="mm" />` |
| Artwork with rulers | `<UICanvasViewport :width="148" :height="105" :rulers="{ unit: 'mm' }" />` |
| An angle | `<UIAngleScale :end="180" />` |
| A path length | `<UIPathScale d="M 0 0 L 100 0" :length="120" unit="mm" />` |
| 3D coordinate axes | `<UICoordinateAxes :size="{ x: 120, y: 80, z: 60 }" />` |

Declare a view value in a file with the `CanvasViewportView` type. Show static
artwork with `:interactive="false"`, and hide only the rulers by passing
`visible: false` in the existing `rulers` options.

## Behavior to check on screen

1. `UIDescriptionList` places static values, status indicators, and inline
   editing inputs in the same rows. On a narrow viewport, values and inputs do
   not overflow.
2. The default `UIWorkspace` has a tool rail on the left, the work area in the
   center, and the property panel on the right. On a narrow viewport the tools
   run horizontally and the property panel reads below the body. The example
   covers toggling panels, zooming, aligning rulers, selecting an object, and
   editing its properties.
3. The inset layout of `UIDashboard` covers project search, sorting, switching
   views, creating a project, and entering and leaving a workspace. The
   documentation navigation also uses Dashboard, so check mobile navigation and
   access to the body together.
