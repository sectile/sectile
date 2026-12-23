import {
  ArrowDown, ArrowDown01, ArrowDownAZ, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUp, ArrowUp01, ArrowUpAZ, ArrowUpDown, Ban,
  CalendarArrowDown, CalendarArrowUp, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsDownUp,
  ChevronsLeft, ChevronsRight, ChevronsUpDown, CircleAlert, CircleCheck, Clock, Columns3, Copy, Download, Ellipsis, Eye, EyeOff,
  File, FileText, FileUp, Funnel, GripVertical, Image, Minus, Move, Paperclip, PanelLeftClose, PanelLeftOpen, Pause, Pencil,
  Play, Plus, RotateCcw, Scan, Search, Star, TextWrap, X,
} from '@lucide/vue'
import { h, inject, type Component, type FunctionalComponent, type InjectionKey, type Ref } from 'vue'

/**
 * The places Opus draws an icon of its own, named by purpose rather than by shape. `previous`, `next`, `first`
 * and `last` follow the reading order and `moveStart` and `moveEnd` the inline axis, so an application that
 * replaces them chooses the glyph for its writing direction.
 */
export type IconPurpose =
  | 'close' | 'clear' | 'remove' | 'cancel' | 'confirm' | 'selected' | 'checked' | 'copied' | 'indeterminate'
  | 'previous' | 'next' | 'first' | 'last' | 'up' | 'down' | 'open' | 'branch' | 'expandAll' | 'collapseAll'
  | 'increase' | 'decrease' | 'zoomIn' | 'zoomOut' | 'fit' | 'reset' | 'retry'
  | 'play' | 'pause' | 'search' | 'download' | 'copy' | 'edit' | 'calendar' | 'time' | 'show' | 'hide' | 'more' | 'filter'
  | 'success' | 'error' | 'attach' | 'upload' | 'drop' | 'file' | 'textFile' | 'image'
  | 'dragHandle' | 'star' | 'blocked' | 'columns' | 'wrapLines' | 'sidebarCollapse' | 'sidebarExpand'
  | 'move' | 'moveUp' | 'moveDown' | 'moveStart' | 'moveEnd'
  | 'unsorted' | 'sortAscending' | 'sortDescending' | 'sortTextAscending' | 'sortTextDescending'
  | 'sortNumberAscending' | 'sortNumberDescending' | 'sortDateAscending' | 'sortDateDescending'

/**
 * The names an icon can be replaced by. It holds every Opus purpose; an application adds its own names by
 * augmenting this interface, so `defineIcon` and `icons` check them too.
 */
export interface IconNames extends Record<IconPurpose, true> {}

export type IconName = keyof IconNames & string

/** Replacements by name; a name left out keeps its default icon. */
export type IconOverrides = { readonly [Name in IconName]?: Component | undefined }

export const iconOverrides: InjectionKey<Readonly<Ref<IconOverrides | undefined>>> = Symbol('SectileOpusIcons')

/**
 * Declares an icon that draws the `icons` replacement for its name from the nearest `AppProvider`, or `fallback`.
 * Each icon is its own export so a build keeps only the default icons it uses.
 */
export function defineIcon(name: IconName, fallback: Component): FunctionalComponent {
  const Icon: FunctionalComponent = props => h(inject(iconOverrides, undefined)?.value?.[name] ?? fallback, props)
  Icon.inheritAttrs = false
  return Icon
}

/** A default glyph that points along the reading order, so it mirrors in right-to-left text; a replacement does not. */
function directional(Glyph: Component): FunctionalComponent {
  return props => h(Glyph, { ...props, 'data-opus-directional': '' })
}

export const CloseIcon = /* @__PURE__ */ defineIcon('close', X)
export const ClearIcon = /* @__PURE__ */ defineIcon('clear', X)
export const RemoveIcon = /* @__PURE__ */ defineIcon('remove', X)
export const CancelIcon = /* @__PURE__ */ defineIcon('cancel', X)
export const ConfirmIcon = /* @__PURE__ */ defineIcon('confirm', Check)
export const SelectedIcon = /* @__PURE__ */ defineIcon('selected', Check)
export const CheckedIcon = /* @__PURE__ */ defineIcon('checked', Check)
export const CopiedIcon = /* @__PURE__ */ defineIcon('copied', Check)
export const IndeterminateIcon = /* @__PURE__ */ defineIcon('indeterminate', Minus)
export const PreviousIcon = /* @__PURE__ */ defineIcon('previous', directional(ChevronLeft))
export const NextIcon = /* @__PURE__ */ defineIcon('next', directional(ChevronRight))
export const FirstIcon = /* @__PURE__ */ defineIcon('first', directional(ChevronsLeft))
export const LastIcon = /* @__PURE__ */ defineIcon('last', directional(ChevronsRight))
export const UpIcon = /* @__PURE__ */ defineIcon('up', ChevronUp)
export const DownIcon = /* @__PURE__ */ defineIcon('down', ChevronDown)
export const OpenIcon = /* @__PURE__ */ defineIcon('open', ChevronDown)
export const BranchIcon = /* @__PURE__ */ defineIcon('branch', ChevronRight)
export const ExpandAllIcon = /* @__PURE__ */ defineIcon('expandAll', ChevronsUpDown)
export const CollapseAllIcon = /* @__PURE__ */ defineIcon('collapseAll', ChevronsDownUp)
export const IncreaseIcon = /* @__PURE__ */ defineIcon('increase', Plus)
export const DecreaseIcon = /* @__PURE__ */ defineIcon('decrease', Minus)
export const ZoomInIcon = /* @__PURE__ */ defineIcon('zoomIn', Plus)
export const ZoomOutIcon = /* @__PURE__ */ defineIcon('zoomOut', Minus)
export const FitIcon = /* @__PURE__ */ defineIcon('fit', Scan)
export const ResetIcon = /* @__PURE__ */ defineIcon('reset', RotateCcw)
export const RetryIcon = /* @__PURE__ */ defineIcon('retry', RotateCcw)
export const PlayIcon = /* @__PURE__ */ defineIcon('play', Play)
export const PauseIcon = /* @__PURE__ */ defineIcon('pause', Pause)
export const SearchIcon = /* @__PURE__ */ defineIcon('search', Search)
export const DownloadIcon = /* @__PURE__ */ defineIcon('download', Download)
export const CopyIcon = /* @__PURE__ */ defineIcon('copy', Copy)
export const EditIcon = /* @__PURE__ */ defineIcon('edit', Pencil)
export const CalendarIcon = /* @__PURE__ */ defineIcon('calendar', CalendarDays)
export const TimeIcon = /* @__PURE__ */ defineIcon('time', Clock)
export const ShowIcon = /* @__PURE__ */ defineIcon('show', Eye)
export const HideIcon = /* @__PURE__ */ defineIcon('hide', EyeOff)
export const MoreIcon = /* @__PURE__ */ defineIcon('more', Ellipsis)
export const FilterIcon = /* @__PURE__ */ defineIcon('filter', Funnel)
export const SuccessIcon = /* @__PURE__ */ defineIcon('success', CircleCheck)
export const ErrorIcon = /* @__PURE__ */ defineIcon('error', CircleAlert)
export const AttachIcon = /* @__PURE__ */ defineIcon('attach', Paperclip)
export const UploadIcon = /* @__PURE__ */ defineIcon('upload', FileUp)
export const DropIcon = /* @__PURE__ */ defineIcon('drop', ArrowDownToLine)
export const FileIcon = /* @__PURE__ */ defineIcon('file', File)
export const TextFileIcon = /* @__PURE__ */ defineIcon('textFile', FileText)
export const ImageIcon = /* @__PURE__ */ defineIcon('image', Image)
export const DragHandleIcon = /* @__PURE__ */ defineIcon('dragHandle', GripVertical)
export const StarIcon = /* @__PURE__ */ defineIcon('star', Star)
export const BlockedIcon = /* @__PURE__ */ defineIcon('blocked', Ban)
export const ColumnsIcon = /* @__PURE__ */ defineIcon('columns', Columns3)
export const WrapLinesIcon = /* @__PURE__ */ defineIcon('wrapLines', TextWrap)
export const SidebarCollapseIcon = /* @__PURE__ */ defineIcon('sidebarCollapse', directional(PanelLeftClose))
export const SidebarExpandIcon = /* @__PURE__ */ defineIcon('sidebarExpand', directional(PanelLeftOpen))
export const MoveIcon = /* @__PURE__ */ defineIcon('move', Move)
export const MoveUpIcon = /* @__PURE__ */ defineIcon('moveUp', ArrowUp)
export const MoveDownIcon = /* @__PURE__ */ defineIcon('moveDown', ArrowDown)
export const MoveStartIcon = /* @__PURE__ */ defineIcon('moveStart', ArrowLeft)
export const MoveEndIcon = /* @__PURE__ */ defineIcon('moveEnd', ArrowRight)
export const UnsortedIcon = /* @__PURE__ */ defineIcon('unsorted', ArrowUpDown)
export const SortAscendingIcon = /* @__PURE__ */ defineIcon('sortAscending', ArrowUp)
export const SortDescendingIcon = /* @__PURE__ */ defineIcon('sortDescending', ArrowDown)
export const SortTextAscendingIcon = /* @__PURE__ */ defineIcon('sortTextAscending', ArrowUpAZ)
export const SortTextDescendingIcon = /* @__PURE__ */ defineIcon('sortTextDescending', ArrowDownAZ)
export const SortNumberAscendingIcon = /* @__PURE__ */ defineIcon('sortNumberAscending', ArrowUp01)
export const SortNumberDescendingIcon = /* @__PURE__ */ defineIcon('sortNumberDescending', ArrowDown01)
export const SortDateAscendingIcon = /* @__PURE__ */ defineIcon('sortDateAscending', CalendarArrowUp)
export const SortDateDescendingIcon = /* @__PURE__ */ defineIcon('sortDateDescending', CalendarArrowDown)
