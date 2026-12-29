// Every exported control with a `size`: how to draw it with one, and the element that is as high as the size.
// tests/control.size.test.mjs compares the names with the published types, so that a new control cannot be left out.
import {
  Avatar, Breadcrumb, Button, Carousel, CarouselNext, CarouselPrevious, CascadeSelect, Checkbox, CheckboxGroup, CheckboxTree, ColorPicker, Combobox, CommandPalette,
  ContextMenu, DateField, DateRangeField, DateTimeField, DateTimeRangeField, Disclosure, DisclosureTrigger, Editable, EmailField, FileInput,
  FileUpload, FileUploadQueue, Form, FormReset, FormSubmit, IconButton, IntervalActionButton, Listbox, Menu, MenuButton, MenuButtonTrigger, Menubar,
  MultiThumbSlider, NavigationMenu, NumberField, Pagination, PaginationFirst, PaginationLast, PasswordField, PinInput, QuantityField, RadioGroup,
  Rating, SearchField, Select, Skeleton, Slider, SpinButton, Stepper, Switch, Tabs, TagsInput, TelField, TextField, TimeField, TimeRangeField, ToggleButton,
  ToggleGroup, Toolbar, ToolbarItem, Transfer, TreeSelect, TreeView, URLField,
} from '@sectile/opus'
import { h } from 'vue'

const label = 'Label'
const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: 'a' }]
const lists = { sourceId: 'l', targetId: 'r', sourceLabel: 'Left', targetLabel: 'Right', nodes: [{ id: 'l', parentID: null }, { id: 'r', parentID: null }, { id: 'z', parentID: 'l' }] }
const groups = [{ id: 'g', label, items: [{ id: 'a', label: 'Alpha' }] }]
const links = [{ id: 'a', label: 'Alpha', href: '#a' }]
const slides = [{ id: 'a', title: 'Alpha' }, { id: 'b', title: 'Beta' }]
const text = () => 'Text'
const icon = () => h('svg', { viewBox: '0 0 24 24' })
/** An open popup, which stands outside the drawn element. */
const shown = { defaultOpen: true }

/** The slots of a case with those that a measurement adds. */
const joined = (slots, parts) => parts ? { ...typeof slots === 'function' ? { default: slots } : slots, ...parts } : slots
const draw = (component, props, slots) => (size, parts) => h(component, { ...props, ...size }, joined(slots, parts))
const within = (parent, props, component, own = {}, slots = text) => (size, parts) => h(parent, props, () => h(component, { ...own, ...size }, joined(slots, parts)))
const field = '.opus-field-control'

/** Fields with an icon at each end, or a part of the application there. */
export const edged = [
  'CascadeSelect', 'Combobox', 'DateField', 'DateRangeField', 'DateTimeField', 'DateTimeRangeField', 'EmailField', 'NumberField', 'PasswordField',
  'QuantityField', 'SearchField', 'Select', 'TagsInput', 'TelField', 'TextField', 'TimeField', 'TimeRangeField', 'TreeSelect', 'URLField',
]
/** Buttons with an icon at each end. The one of a menu has the mark that opens the menu at its end. */
export const edgedButtons = ['Button', 'FormReset', 'FormSubmit', 'IntervalActionButton', 'MenuButtonTrigger', 'ToggleButton']

/** A name is that of the export, and what is measured of it where a control has a list of its own too. */
export const sized = {
  'Avatar': [draw(Avatar, { name: 'Alpha Beta' }), '.opus-avatar'],
  'Breadcrumb': [draw(Breadcrumb, { items: links }), '.opus-breadcrumb__place'],
  'Button': [draw(Button, {}, text), 'button'],
  'Button with an icon alone': [draw(Button, { icon, label }), 'button'],
  'CarouselNext': [within(Carousel, { label, slides }, CarouselNext, {}, null), 'button'],
  'CarouselPrevious': [within(Carousel, { label, slides }, CarouselPrevious, {}, null), 'button'],
  'CascadeSelect': [draw(CascadeSelect, { label, nodes }), 'button'],
  'CascadeSelect in place': [draw(CascadeSelect, { inline: true, label, nodes }), '[data-part="item"]'],
  'CascadeSelect rows': [draw(CascadeSelect, { ...shown, label, nodes }), '[data-part="item"]'],
  'Checkbox': [draw(Checkbox, { label }), '.opus-choice'],
  'CheckboxGroup': [draw(CheckboxGroup, { label, options }), '[data-part="item"]'],
  'CheckboxTree': [draw(CheckboxTree, { label, nodes }), '[role="treeitem"]'],
  'ColorPicker': [draw(ColorPicker, { label }), '.opus-color-sample'],
  'Combobox': [draw(Combobox, { label, options }), 'input'],
  'Combobox rows': [draw(Combobox, { ...shown, label, options }), '[role="option"]'],
  'CommandPalette': [draw(CommandPalette, { inline: true, label, groups }), field],
  'CommandPalette rows': [draw(CommandPalette, { inline: true, label, groups }), '[role="option"]'],
  'ContextMenu': [draw(ContextMenu, { ...shown, label, items: nodes }, { trigger: () => h(Button, null, text) }), '[role="menuitem"]'],
  'DateField': [draw(DateField, { label, picker: true }), field],
  'DateRangeField': [draw(DateRangeField, { label, picker: true }), field],
  'DateTimeField': [draw(DateTimeField, { label, picker: true }), field],
  'DateTimeRangeField': [draw(DateTimeRangeField, { label, picker: true }), field],
  'DisclosureTrigger': [within(Disclosure, {}, DisclosureTrigger), 'button'],
  'EmailField': [draw(EmailField, { label }), field],
  'FileInput': [draw(FileInput, { label }), field],
  'FileUpload': [draw(FileUpload, { label }), field],
  'FileUploadQueue': [draw(FileUploadQueue, { label, items: [], adapter: { upload: async () => {} } }), 'button'],
  'FormReset': [within(Form, {}, FormReset), 'button'],
  'FormSubmit': [within(Form, {}, FormSubmit), 'button'],
  'IconButton': [draw(IconButton, { icon, label }), 'button'],
  'IntervalActionButton': [draw(IntervalActionButton, {}, text), 'button'],
  'Listbox': [draw(Listbox, { label, options }), '[role="option"]'],
  'Menu': [draw(Menu, { label, items: nodes }), '[role="menuitem"]'],
  'MenuButton': [draw(MenuButton, { label, items: nodes }), 'button'],
  'MenuButton rows': [draw(MenuButton, { ...shown, label, items: nodes }), '[role="menuitem"]'],
  'MenuButtonTrigger': [within(MenuButton, { label, items: nodes }, MenuButtonTrigger), 'button'],
  'Menubar': [draw(Menubar, { label, items: nodes }), '[data-part="root"] > [data-part="item"]'],
  // The filled part starts with the rail, so that it tells where the slider starts.
  'MultiThumbSlider': [draw(MultiThumbSlider, { label, thumbs: ['a', 'b'], min: '0', max: '9', step: '1', modelValue: ['0', '2'] }), '[data-part="root"]'],
  'NavigationMenu': [draw(NavigationMenu, { label, items: links }), '[data-part="item"]'],
  'NavigationMenu in a rail': [draw(NavigationMenu, { label, presentation: 'popover', items: links }), '.opus-navigation-rail [data-part="item"], .opus-navigation-rail a'],
  'NumberField': [draw(NumberField, { label, modelValue: '1' }), '.opus-number-control'],
  'Pagination': [draw(Pagination, { label, total: 200 }), '.opus-pagination__page'],
  'Pagination with own parts': [draw(Pagination, { label, total: 200 }, () => h(PaginationFirst)), 'button'],
  'PaginationFirst': [within(Pagination, { label, total: 200 }, PaginationFirst, {}, null), 'button'],
  'PaginationLast': [within(Pagination, { label, total: 200 }, PaginationLast, {}, null), 'button'],
  'PasswordField': [draw(PasswordField, { label }), field],
  'PinInput': [draw(PinInput, { label, length: 2 }), 'input'],
  'QuantityField': [draw(QuantityField, { label, unit: 'metre', unitSystem: 'metric', modelValue: { value: '1', unit: 'metre' } }), '.opus-quantity-control'],
  'RadioGroup': [draw(RadioGroup, { label, options }), '[data-part="item"]'],
  'RadioGroup of segments': [draw(RadioGroup, { label, options, variant: 'segmented' }), '.opus-segmented'],
  'Rating': [draw(Rating, { label, options }), '.opus-rating__item'],
  'SearchField': [draw(SearchField, { label }), field],
  'Skeleton': [draw(Skeleton, { shape: 'block' }), '.opus-skeleton'],
  'Skeleton of an avatar': [draw(Skeleton, { shape: 'circle' }), '.opus-skeleton'],
  'Select': [draw(Select, { label, options }), 'button'],
  'Select rows': [draw(Select, { ...shown, label, options }), '[role="option"]'],
  'Slider': [draw(Slider, { label }), '[data-part="root"]'],
  'Slider in a frame': [draw(Slider, { label, variant: 'outline' }), '[data-part="root"]'],
  'SpinButton': [draw(SpinButton, { label, min: '0', max: '9', modelValue: '1' }), '[data-part="root"]'],
  'Stepper': [draw(Stepper, { label, items: options, orientation: 'vertical' }), '[role="tab"]'],
  'Switch': [draw(Switch, { label }), '.opus-choice'],
  'Switch without a text': [draw(Switch, { 'aria-label': label }), '.opus-switch__track'],
  'Switch in a card': [draw(Switch, { variant: 'card', label }), '.opus-choice'],
  'Tabs': [draw(Tabs, { label, items: options }), '[role="tab"]'],
  'Tabs in a tray': [draw(Tabs, { label, items: options, variant: 'soft' }), '.opus-tabs__strip'],
  'TagsInput': [draw(TagsInput, { label, modelValue: ['a'] }), '.opus-field-control, [data-part="root"]'],
  'TelField': [draw(TelField, { label }), field],
  'TextField': [draw(TextField, { label }), 'input'],
  'TimeField': [draw(TimeField, { label, picker: true }), field],
  'TimeRangeField': [draw(TimeRangeField, { label, picker: true }), field],
  'ToggleButton': [draw(ToggleButton, {}, text), 'button'],
  'ToggleButton with an icon alone': [draw(ToggleButton, { icon, label }), 'button'],
  'ToggleGroup': [draw(ToggleGroup, { label, options }), '[data-part="root"]'],
  'ToolbarItem': [within(Toolbar, { label, items: ['a'] }, ToolbarItem, { value: 'a' }), '[data-part="item"]'],
  'Transfer': [draw(Transfer, lists), '[role="option"]'],
  'TreeSelect': [draw(TreeSelect, { label, nodes }), 'input'],
  'TreeSelect rows': [draw(TreeSelect, { ...shown, label, nodes }), '[role="treeitem"]'],
  'TreeView': [draw(TreeView, { label, nodes }), '[role="treeitem"]'],
  'URLField': [draw(URLField, { label }), field],
}

/** Controls that have no height of their own without a size, each measured with one. */
export const withoutDefault = {
  // The text of a page, which its reader can change in place.
  'Editable': [draw(Editable, { label, modelValue: 'Text' }), '[data-part="area"]'],
}
