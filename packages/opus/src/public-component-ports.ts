import type { ComponentInstance as Instance, ComponentProps as Props, NamedKeysOnly as Named, PublicComponentTypes as Library } from './component.contracts'
import type { ComponentRegistration, PublicComponentName, publicComponents } from './public-registry'

type Registry = typeof publicComponents
type Capability = NonNullable<ComponentRegistration['features']>[number]
type FunctionContext<C> = C extends (props: never, context: infer Context, ...args: never[]) => unknown
  ? NonNullable<Context> : never
type FunctionExpose<C> = C extends (props: never, context: never, expose: infer Expose, ...args: never[]) => unknown
  ? NonNullable<Expose> extends (value: infer Value) => unknown ? Value : never : never
type InstanceSlots<I> = I extends { $slots: infer S } ? S : never
type FunctionSlots<T> = T extends { slots: infer S } ? S : never
type Slots<C> = InstanceSlots<Instance<C>> | FunctionSlots<FunctionContext<C>>
type ConcreteKeys<T> = T extends unknown
  ? { [K in keyof Named<T> & string]: 0 extends 1 & NonNullable<Named<T>[K]> ? never : K }[keyof Named<T> & string]
  : never
type Member<C> =
  | `prop:${ConcreteKeys<Props<C>>}`
  | `slot:${ConcreteKeys<Slots<C>>}`
  | `expose:${ConcreteKeys<Instance<C> | FunctionExpose<C>>}`
type Features<R> = R extends { features: readonly (infer F extends Capability)[] } ? F : never
type DirectFeatures<N extends PublicComponentName> = Registry[N]['kind'] extends 'part'
  ? Extract<Features<Registry[N]>, 'presence'> : Features<Registry[N]>
type DirectName = { [N in PublicComponentName]: [DirectFeatures<N>] extends [never] ? never : N }[PublicComponentName]
type CatalogPorts = {
  [N in DirectName]: { readonly [F in DirectFeatures<N>]: readonly [Member<Library[N]>, ...Member<Library[N]>[]] }
}

const model = ['prop:modelValue', 'prop:defaultValue', 'prop:disabled', 'prop:readonly'] as const
const popup = ['prop:open', 'prop:defaultOpen', 'prop:onUpdate:open'] as const
const panel = ['prop:defaultOpen', 'prop:onOpenChangeRequest'] as const
const presence = ['prop:unmountOnExit'] as const
const prepared = ['prop:controller', 'slot:body', 'slot:feedback', 'expose:requestClose'] as const
const commands = ['prop:actions', 'prop:onInvoke'] as const
const buttonAction = ['prop:action', 'prop:onClick', 'prop:type', 'prop:to'] as const
const virtual = ['prop:items', 'prop:getID', 'slot:item', 'expose:scrollToID'] as const

const directPorts = {
  Accordion: { collection: ['prop:items', 'prop:modelValue', 'slot:panel'], presence },
  AlertDialog: { action: prepared, overlay: panel, presence },
  Anchor: { action: ['prop:to', 'prop:href', 'prop:disabled'] },
  AppProvider: { host: ['prop:host', 'prop:theme', 'prop:temporal', 'slot:default'], overlay: ['prop:confirm', 'slot:confirm'], status: ['prop:toast'] },
  AsyncAction: { action: ['prop:work', 'slot:default'] },
  AsyncContent: { data: ['prop:source', 'prop:query', 'prop:state', 'prop:empty', 'slot:default', 'slot:loading', 'slot:empty', 'slot:error'] },
  Avatar: { status: ['prop:src', 'prop:name'] },
  Breadcrumb: { collection: ['prop:items', 'slot:item'] },
  Button: { action: buttonAction },
  IconButton: { action: buttonAction },
  IntervalActionButton: { action: ['prop:action', 'prop:run', 'prop:onClick'] },
  Calendar: { form: model },
  Carousel: { collection: ['prop:slides', 'prop:modelValue', 'slot:slide'], presence },
  CascadeSelect: { collection: ['prop:nodes', 'prop:highlightedValue'], form: model, overlay: popup, presence },
  Chart: { collection: ['prop:series', 'prop:onUpdate:view', 'expose:controller'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  BarChart: { collection: ['prop:data', 'prop:series'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  LineChart: { collection: ['prop:data', 'prop:series'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  BandChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  BoxPlotChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  CalendarHeatmap: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  CandlestickChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  ComboChart: { collection: ['prop:data', 'prop:series'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  HeatmapChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  HierarchyChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  HistogramChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  IntervalChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  PieChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  RadarChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  SankeyChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  ScatterChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  WaterfallChart: { collection: ['prop:data'], overlay: ['prop:tooltip', 'slot:tooltip'] },
  Checkbox: { form: model },
  CheckboxGroup: { form: model },
  CheckboxTree: { collection: ['prop:nodes', 'prop:expandedValues', 'prop:highlightedValue'], form: model, presence },
  ColorPicker: { form: [...model, 'prop:draft', 'prop:onUpdate:format'] },
  Combobox: { collection: ['prop:options', 'prop:onSearch', 'prop:itemID', 'prop:highlightedValue'], overlay: popup, form: model, presence },
  CommandPalette: { data: ['prop:groups', 'prop:onInvoke', 'slot:item'], overlay: [...popup, 'prop:inline', 'slot:trigger'], presence },
  ConfirmProvider: { action: ['slot:dialog'] },
  ContextMenu: { action: commands, overlay: popup, presence },
  CopyToClipboard: { action: ['prop:value', 'prop:writeText', 'slot:default'] },
  Dashboard: { host: ['prop:sidebarCollapsed', 'slot:sidebar'] },
  DashboardNavItem: { action: ['prop:href', 'prop:to', 'prop:onUpdate:expanded'] },
  DataGrid: { data: ['prop:data', 'prop:pageSize', 'prop:query', 'slot:cell', 'expose:reload'] },
  DataTable: { data: ['prop:data', 'prop:pageSize', 'prop:query', 'slot:cell', 'expose:reload'] },
  DateField: { form: model, overlay: ['prop:picker', ...popup], presence },
  DateRangeField: { form: model, overlay: ['prop:picker', ...popup], presence },
  DateTimeField: { form: model, overlay: ['prop:picker', ...popup], presence },
  DateTimeRangeField: { form: model, overlay: ['prop:picker', ...popup], presence },
  Dialog: { action: prepared, overlay: panel, presence },
  Disclosure: { collection: ['prop:modelValue', 'prop:defaultValue', 'prop:onUpdate:modelValue'], presence },
  DisclosureContent: { presence },
  Drawer: { action: prepared, overlay: panel, presence },
  Editable: { form: [...model, 'prop:validate', 'prop:onEditingChange'] },
  EmailField: { form: [...model, 'expose:focus'] },
  PasswordField: { form: [...model, 'expose:focus'] },
  SearchField: { form: [...model, 'expose:focus'] },
  TelField: { form: [...model, 'expose:focus'] },
  URLField: { form: [...model, 'expose:focus'] },
  Feed: { data: ['prop:onRequestWindow', 'prop:requestGeneration', 'prop:total'], collection: ['prop:items', 'prop:start', 'slot:item'] },
  FileInput: { form: model },
  FileList: { collection: ['prop:items', 'prop:layout', 'slot:actions', 'slot:metadata', 'slot:empty'] },
  FileUpload: { action: ['prop:adapter', 'slot:upload', 'slot:cancel', 'slot:status'] },
  FileUploadQueue: { action: ['prop:adapter', 'expose:start', 'expose:cancel', 'expose:snapshot'] },
  Form: { form: ['prop:schema', 'prop:validate', 'prop:submit', 'prop:onDiagnosticsChange', 'slot:default'] },
  FormControl: { form: ['prop:getValue', 'prop:prepareSubmission', 'prop:reset'] },
  FormField: { form: ['prop:name', 'prop:required', 'slot:message'] },
  FormFieldGroup: { form: ['prop:modelValue', 'prop:onUpdate:modelValue', 'slot:message'] },
  FormReset: { form: ['prop:disabled', 'slot:default'] },
  FormSubmit: { form: ['prop:disabled', 'slot:default'] },
  Fullscreen: { host: ['prop:asChild', 'slot:default'] },
  Grid: { collection: ['prop:rows', 'prop:editMode', 'prop:onEditCommit'] },
  HostProvider: { host: ['prop:portalTarget', 'prop:active', 'slot:default'] },
  Image: { status: ['prop:src', 'prop:onLoad', 'prop:onError', 'slot:loading', 'slot:fallback'] },
  InfiniteScroll: { data: ['prop:source', 'prop:edge', 'slot:default'] },
  InView: { host: ['prop:root', 'prop:onEnter', 'prop:onLeave'] },
  Lightbox: { collection: ['prop:items', 'prop:index', 'prop:onUpdate:index'], overlay: ['prop:open', 'prop:viewTransition', 'prop:onUpdate:open'], presence },
  Listbox: { collection: ['prop:options', 'prop:selectionMode', 'prop:highlightedValue'], form: model },
  MediaGesture: { host: ['prop:start', 'prop:onGestureMove', 'prop:onGestureEnd', 'slot:default'] },
  Menu: { action: commands, presence },
  MenuButton: { action: commands, overlay: popup, presence },
  Menubar: { action: commands, presence },
  Meter: { status: ['prop:value', 'prop:formatValue'] },
  MeterGroup: { status: ['prop:items', 'prop:formatTotal'] },
  MultiThumbSlider: { form: [...model, 'prop:thumbs'] },
  NavigationMenu: { collection: ['prop:items', 'prop:onInvoke'], overlay: ['prop:presentation', 'prop:open', 'prop:onUpdate:open'], presence },
  NumberField: { form: [...model, 'expose:commitValue'] },
  OverlayMotionSurface: { overlay: ['prop:open', 'prop:trackAnchor', 'prop:motion', 'expose:retarget'] },
  Pagination: { collection: ['prop:total', 'prop:modelValue', 'prop:itemsPerPage'] },
  PinInput: { form: [...model, 'prop:onComplete'] },
  Popover: { action: prepared, overlay: [...panel, 'prop:mode'], presence },
  Primitive: { host: ['prop:elementRef', 'expose:element'] },
  Progress: { status: ['prop:value', 'prop:max', 'slot:value'] },
  QuantityField: { form: [...model, 'prop:displayUnit', 'prop:onCommit'] },
  RadioGroup: { form: model },
  RangeCalendar: { form: model },
  Rating: { form: model },
  ScrollArea: { host: ['prop:axis', 'expose:controller'] },
  ScrollSpy: { host: ['prop:root', 'prop:content', 'prop:selector', 'slot:default'] },
  Select: { collection: ['prop:options', 'prop:highlightedValue', 'slot:value'], overlay: popup, form: model, presence },
  SequenceReorder: { collection: ['prop:items', 'prop:selected', 'prop:onInteractionChange'] },
  SharedPopover: { presence },
  SharedTooltip: { presence },
  Sheet: { action: prepared, overlay: panel, presence },
  Slider: { form: model },
  SpinButton: { form: [...model, 'prop:draft', 'prop:onUpdate:draft'] },
  Spinner: { status: ['prop:label', 'prop:variant'] },
  Stepper: { collection: ['prop:items', 'prop:modelValue', 'prop:onActivate', 'slot:panel'], presence },
  Switch: { form: model },
  Tabs: { collection: ['prop:items', 'prop:modelValue', 'prop:onActivate', 'prop:variant', 'prop:reorderable', 'prop:onReorderRequest', 'slot:panel', 'slot:tab-end', 'slot:empty'], presence },
  TabularColumnMenu: { presence },
  TabularColumnVisibility: { presence },
  TabularExportMenu: { presence },
  TabularFilterPopover: { presence },
  TagsInput: { form: model },
  TemporalProvider: { host: ['prop:referenceDate', 'prop:formatting', 'prop:inputFormats'] },
  TextField: { form: [...model, 'expose:focus'] },
  ThemeProvider: { host: ['prop:theme', 'prop:asChild', 'slot:default'] },
  TimeField: { form: model, overlay: ['prop:picker', ...popup], presence },
  TimeRangeField: { form: model, overlay: ['prop:picker', ...popup], presence },
  Timer: { status: ['prop:onTick', 'prop:onComplete', 'slot:display'] },
  Toast: { overlay: ['prop:value', 'prop:asChild'], status: ['prop:value', 'slot:default'] },
  ToastProvider: { overlay: ['prop:closeOnEscape', 'prop:swipeThreshold'], status: ['prop:toasts', 'prop:onUpdate:toasts'] },
  ToggleButton: { form: model },
  ToggleGroup: { form: model },
  Toolbar: { action: commands },
  Tooltip: { overlay: [...popup, 'prop:openDelay'], presence },
  Transfer: { collection: ['prop:nodes', 'prop:onMove', 'expose:move'], form: ['prop:disabled', 'prop:readonly', 'prop:name'] },
  TreeGrid: { collection: ['prop:rows', 'prop:getCellValue', 'prop:setCellValue', 'prop:expandedValues'] },
  TreeReorder: { collection: ['prop:nodes', 'prop:selected', 'expose:move'] },
  TreeSelect: { collection: ['prop:nodes', 'prop:onSearch', 'expose:resolveSearch'], overlay: popup, form: model, presence },
  TreeView: { collection: ['prop:nodes', 'prop:expandedValues', 'prop:highlightedValue'], presence },
  VirtualGrid: { collection: virtual },
  VirtualList: { collection: virtual },
  VirtualMasonry: { collection: virtual },
  VirtualSpatial: { collection: virtual },
  Virtualizer: { collection: ['prop:scrollport', 'prop:measure', 'prop:onPlanChange'] },
  WindowSplitter: { host: ['prop:orientation', 'slot:before', 'slot:after', 'prop:onUpdate:modelValue'] },
  Workspace: { host: ['prop:floatingControls', 'slot:tools', 'slot:inspector'] },
} as const satisfies CatalogPorts

export interface PublicComponentPort {
  readonly owner: string
  readonly members: readonly string[]
}

const portTable: Partial<Record<string, Partial<Record<Capability, readonly string[]>>>> = directPorts

export function resolvePublicComponentPorts(name: string, registration: ComponentRegistration) {
  const owner = registration.kind === 'part' ? registration.owner : name
  const ownerFeatures = Object.keys(portTable[owner] ?? {}) as Capability[]
  return (registration.features ?? ownerFeatures).map(feature => {
    const memberOwner = portTable[name]?.[feature] ? name : owner
    const members = portTable[memberOwner]?.[feature]
    if (!members) throw new TypeError(`Missing ${feature} port for ${name} under ${owner}.`)
    return [feature, { owner: memberOwner, members } satisfies PublicComponentPort] as const
  })
}
