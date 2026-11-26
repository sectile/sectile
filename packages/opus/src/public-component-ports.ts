import type * as library from "./library-exports";
import type { ComponentRegistration, PublicComponentName, publicComponents } from "./public-registry";

type Library = typeof library;
type Registry = typeof publicComponents;
type Capability = NonNullable<ComponentRegistration["features"]>[number];
// Vue's generated slot declaration adds a constructor alongside the original
// component constructor. Read both so the slot overload cannot erase props.
type Instance<C> = C extends {
  new (...args: never[]): infer First;
  new (...args: never[]): infer Second;
} ? First | Second : C extends abstract new (...args: never[]) => infer I ? I : never;
type FunctionProps<C> = C extends (props: infer P, ...args: never[]) => unknown ? P : never;
type FunctionContext<C> = C extends (props: never, context: infer Context, ...args: never[]) => unknown
  ? NonNullable<Context> : never;
type FunctionExpose<C> = C extends (props: never, context: never, expose: infer Expose, ...args: never[]) => unknown
  ? NonNullable<Expose> extends (value: infer Value) => unknown ? Value : never : never;
type InstanceProps<I> = I extends { $props: infer P } ? P : never;
type InstanceSlots<I> = I extends { $slots: infer S } ? S : never;
type FunctionSlots<T> = T extends { slots: infer S } ? S : never;
type Props<C> = InstanceProps<Instance<C>> | FunctionProps<C>;
type Slots<C> = InstanceSlots<Instance<C>> | FunctionSlots<FunctionContext<C>>;
type Named<T> = {
  [K in keyof T as string extends K ? never : number extends K ? never : symbol extends K ? never : K]: T[K]
};
type ConcreteKeys<T> = T extends unknown
  ? { [K in keyof Named<T> & string]: 0 extends 1 & NonNullable<Named<T>[K]> ? never : K }[keyof Named<T> & string]
  : never;
type Member<C> =
  | `prop:${ConcreteKeys<Props<C>>}`
  | `slot:${ConcreteKeys<Slots<C>>}`
  | `expose:${ConcreteKeys<Instance<C> | FunctionExpose<C>>}`;
type Features<R> = R extends { features: readonly (infer F extends Capability)[] } ? F : never;
type DirectName = {
  [N in PublicComponentName]: Registry[N]["kind"] extends "part" ? never
    : [Features<Registry[N]>] extends [never] ? never : N
}[PublicComponentName];
type CatalogPorts = {
  [N in DirectName]: { readonly [F in Features<Registry[N]>]: readonly [Member<Library[N]>, ...Member<Library[N]>[]] }
};

const model = ["prop:modelValue", "prop:defaultValue", "prop:disabled", "prop:readonly"] as const;
const popup = ["prop:open", "prop:defaultOpen", "prop:onUpdate:open"] as const;
const prepared = ["prop:controller", "slot:body", "slot:feedback", "expose:requestClose"] as const;
const commands = ["prop:actions", "prop:onInvoke"] as const;
const virtual = ["prop:items", "prop:getID", "slot:item", "expose:scrollToID"] as const;

const directPorts = {
  Accordion: { collection: ["prop:items", "prop:modelValue", "slot:panel"] },
  AlertDialog: { action: prepared, overlay: popup },
  Anchor: { action: ["prop:to", "prop:href", "prop:disabled"] },
  AppProvider: { host: ["prop:host", "prop:theme", "prop:temporal", "slot:default"], overlay: ["prop:confirm", "slot:confirm"], status: ["prop:toast"] },
  AsyncAction: { action: ["prop:work", "slot:default"] },
  Button: { action: ["prop:action", "prop:onClick", "prop:type", "prop:to"] },
  Calendar: { form: model },
  Carousel: { collection: ["prop:slides", "prop:modelValue", "slot:slide"] },
  CascadeList: { collection: ["prop:nodes", "prop:onHighlight"], form: model },
  CascadeSelect: { collection: ["prop:nodes", "prop:onHighlight"], form: model, overlay: popup },
  Chart: { collection: ["prop:series", "prop:onUpdate:view", "expose:controller"], overlay: ["prop:tooltip", "slot:tooltip"] },
  Checkbox: { form: model },
  CheckboxGroup: { form: model },
  CheckboxTree: { collection: ["prop:nodes", "prop:expandedValues", "prop:highlightedValue"], form: model },
  ColorPicker: { form: [...model, "prop:draft", "prop:onUpdate:format"] },
  Combobox: { collection: ["prop:items", "prop:itemId", "prop:onHighlight"], overlay: popup, form: model },
  CommandPalette: { data: ["prop:groups", "prop:onSelect", "slot:item"] },
  ConfirmProvider: { action: ["slot:dialog"] },
  ContextMenu: { action: commands, overlay: popup },
  CopyToClipboard: { action: ["prop:value", "slot:default"] },
  Dashboard: { host: ["prop:sidebarCollapsed", "slot:sidebar"] },
  DashboardNavItem: { action: ["prop:href", "prop:to", "prop:onUpdate:expanded"] },
  DataGrid: { data: ["prop:data", "prop:pageSize", "slot:cell"] },
  DataTable: { data: ["prop:data", "prop:pageSize", "slot:cell"] },
  DateField: { form: model },
  DatePicker: { form: model, overlay: popup },
  DateRangeField: { form: model },
  DateRangePicker: { form: model, overlay: popup },
  DateTimeField: { form: model },
  DateTimePicker: { form: model, overlay: popup },
  DateTimeRangeField: { form: model },
  DateTimeRangePicker: { form: model, overlay: popup },
  Dialog: { action: prepared, overlay: popup },
  Disclosure: { collection: ["prop:modelValue", "prop:defaultValue", "prop:onUpdate:modelValue"] },
  Drawer: { action: prepared, overlay: popup },
  Editable: { form: [...model, "prop:validate", "prop:onUpdate:editing"] },
  Feed: { data: ["prop:onRequestWindow", "prop:requestGeneration"], collection: ["prop:items", "prop:getPosition", "slot:item"] },
  FileInput: { form: model },
  FileUpload: { action: ["prop:adapter", "slot:upload", "slot:cancel", "slot:status"] },
  FileUploadQueue: { action: ["prop:adapter", "expose:start", "expose:cancel", "expose:snapshot"] },
  Form: { form: ["prop:schema", "prop:validate", "prop:onSubmit", "slot:default"] },
  FormControl: { form: ["prop:getValue", "prop:prepareSubmission", "prop:reset"] },
  FormField: { form: ["prop:name", "prop:required", "slot:message"] },
  FormFieldGroup: { form: ["prop:modelValue", "prop:onUpdate:modelValue", "slot:message"] },
  FormReset: { form: ["prop:disabled", "slot:default"] },
  FormSubmit: { form: ["prop:disabled", "slot:default"] },
  Fullscreen: { host: ["prop:asChild", "slot:default"] },
  Grid: { collection: ["prop:rows", "prop:editMode", "prop:onEditCommit"] },
  HostProvider: { host: ["prop:portalTarget", "prop:active", "slot:default"] },
  Image: { status: ["prop:src", "slot:fallback"] },
  InfiniteScroll: { data: ["prop:source", "prop:edge", "slot:default"] },
  InView: { host: ["prop:root", "prop:onEnter", "prop:onLeave"] },
  Input: { form: [...model, "expose:focus"] },
  Lightbox: { collection: ["prop:items", "prop:index", "prop:onUpdate:index"], overlay: ["prop:open", "prop:motion", "prop:onUpdate:open"] },
  Listbox: { collection: ["prop:items", "prop:selectionMode", "prop:onHighlight"], form: model },
  MediaGesture: { host: ["prop:start", "prop:onMove", "prop:onEnd", "slot:default"] },
  Menu: { action: commands },
  MenuButton: { action: commands, overlay: popup },
  Menubar: { action: commands },
  Meter: { status: ["prop:value", "prop:formatValue"] },
  MeterGroup: { status: ["prop:items", "prop:formatTotal"] },
  MonthPicker: { form: model, overlay: popup },
  MonthRangePicker: { form: model, overlay: popup },
  MultiThumbSlider: { form: [...model, "prop:thumbs"] },
  NavigationMenu: { collection: ["prop:items", "prop:onInvoke"] },
  NavigationMenuPopover: { overlay: ["prop:open", "prop:onUpdate:open", "prop:items"] },
  NumberField: { form: [...model, "expose:commitValue"] },
  OverlayMotionSurface: { overlay: ["prop:open", "prop:trackAnchor", "prop:motion", "expose:retarget"] },
  Pagination: { collection: ["prop:total", "prop:modelValue", "prop:itemsPerPage"] },
  PinInput: { form: [...model, "prop:onCompletion"] },
  Popover: { action: prepared, overlay: popup },
  Primitive: { host: ["prop:elementRef", "expose:element"] },
  Progress: { status: ["prop:value", "prop:max", "slot:value"] },
  QuantityField: { form: [...model, "prop:displayUnit", "prop:onCommit"] },
  RadioGroup: { form: model },
  RangeCalendar: { form: model, overlay: popup },
  Rating: { form: model },
  ScrollArea: { host: ["prop:axis", "expose:controller"] },
  ScrollSpy: { host: ["prop:sections", "prop:root", "slot:default"] },
  Select: { collection: ["prop:options", "prop:onHighlight", "slot:value"], overlay: popup, form: model },
  SequenceReorder: { collection: ["prop:items", "prop:selected", "prop:onInteraction-change"] },
  Sheet: { action: prepared, overlay: popup },
  Slider: { form: model },
  SpinButton: { form: [...model, "prop:draft", "prop:onUpdate:draft"] },
  Spinner: { status: ["prop:label", "prop:variant"] },
  Stepper: { collection: ["prop:items", "prop:modelValue", "prop:onActivate", "slot:panel"] },
  Switch: { form: model },
  Tabs: { collection: ["prop:items", "prop:modelValue", "prop:onActivate", "prop:variant", "prop:onClose", "prop:onReorder", "slot:panel", "slot:actions", "slot:empty"] },
  TagsInput: { form: model },
  TemporalProvider: { host: ["prop:referenceDate", "prop:formatting", "prop:inputFormats"] },
  ThemeProvider: { host: ["prop:theme", "prop:asChild", "slot:default"] },
  TimeField: { form: model },
  TimePicker: { form: model, overlay: popup },
  TimeRangeField: { form: model },
  Timer: { status: ["prop:onTick", "prop:onComplete", "slot:display"] },
  Toast: { overlay: ["prop:value", "prop:asChild"], status: ["prop:value", "slot:default"] },
  ToastProvider: { overlay: ["prop:dismissOnEscape", "prop:swipeThreshold"], status: ["prop:toasts", "prop:onUpdate:toasts"] },
  ToggleButton: { form: model },
  ToggleGroup: { form: model },
  Toolbar: { action: commands },
  Tooltip: { overlay: [...popup, "prop:openDelay"] },
  Transfer: { collection: ["prop:nodes", "prop:onMove", "expose:move"], form: ["prop:disabled", "prop:readonly", "prop:name"] },
  TreeGrid: { collection: ["prop:rows", "prop:getCellValue", "prop:setCellValue", "prop:expandedValue"] },
  TreeReorder: { collection: ["prop:nodes", "prop:selected", "expose:move"] },
  TreeSelect: { collection: ["prop:nodes", "prop:onSearch", "expose:resolveSearch"], overlay: popup, form: model },
  TreeView: { collection: ["prop:nodes", "prop:expandedValues", "prop:highlightedValue"] },
  VirtualGrid: { collection: virtual },
  VirtualList: { collection: virtual },
  VirtualMasonry: { collection: virtual },
  VirtualSpatial: { collection: virtual },
  Virtualizer: { collection: ["prop:scrollport", "prop:measure", "prop:onPlanChange"] },
  WindowSplitter: { host: ["prop:orientation", "slot:before", "slot:after", "prop:onUpdate:modelValue"] },
  Workspace: { host: ["prop:floatingControls", "slot:tools", "slot:inspector"] },
  YearPicker: { form: model, overlay: popup },
  YearRangePicker: { form: model, overlay: popup },
} as const satisfies CatalogPorts;

export interface PublicComponentPort {
  readonly owner: string;
  readonly members: readonly string[];
}

const portTable: Partial<Record<string, Partial<Record<Capability, readonly string[]>>>> = directPorts;

export function resolvePublicComponentPorts(name: string, registration: ComponentRegistration) {
  const owner = registration.kind === "part" ? registration.owner : name;
  const ownerFeatures = Object.keys(portTable[owner] ?? {}) as Capability[];
  return (registration.features ?? ownerFeatures).map(feature => {
    const members = portTable[owner]?.[feature];
    if (!members) throw new TypeError(`Missing ${feature} port for ${name} under ${owner}.`);
    return [feature, { owner, members } satisfies PublicComponentPort] as const;
  });
}
