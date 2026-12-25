import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide,
  shallowRef, watch, type Component, type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import {
  createPagination, getPaginationItemAttributes, getPaginationItemLabel, getPaginationRootAttributes, getPaginationView, reconcilePaginationPage,
  type PaginationConnection, type PaginationControl,
  type PaginationItem as PaginationViewItem, type PaginationItemRange,
} from '@sectile/dom/pagination'
import { replaceConnection } from '@sectile/dom/connection'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { renderNamedPart } from './internal/part-contract.js'

export interface PaginationRootProps {
  /** How many items there are, or null when that is unknown. */
  readonly total: number | null
  /** How many pages can be reached. Defaults to all of a total, and to 1 without one. The shown page always counts. */
  readonly pageCount?: number | undefined
  /** Whether the last of those pages ends the list. Defaults to whether they hold a known total. */
  readonly ended?: boolean | undefined
  /** The earliest page that can be reached going back, for a list that is read by cursor. */
  readonly firstPage?: number | undefined
  /** The items of the shown page are on their way. It marks the pagination as busy and holds back nothing. */
  readonly loading?: boolean
  readonly modelValue?: number
  readonly defaultValue?: number
  readonly itemsPerPage?: number
  readonly defaultItemsPerPage?: number
  readonly siblingCount?: number
  readonly showEdges?: boolean
  readonly showControls?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly getPageLabel?: (page: number) => string
  readonly getControlLabel?: (control: PaginationControl) => string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export type PaginationPageLabelResolver = NonNullable<PaginationRootProps['getPageLabel']>
export type PaginationControlLabelResolver = NonNullable<PaginationRootProps['getControlLabel']>
export interface PaginationRootSlotProps {
  readonly page: number
  readonly itemsPerPage: number
  readonly pageCount: number
  readonly range: PaginationItemRange
  readonly items: readonly PaginationViewItem[]
}
export interface PaginationItemProps { readonly item: PaginationViewItem; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface PaginationItemSlotProps { readonly item: PaginationViewItem; readonly selected: boolean; readonly disabled: boolean }

interface PaginationContext {
  readonly state: ComputedRef<PaginationRootSlotProps>
  readonly disabled: ComputedRef<boolean>
  readonly readonly: ComputedRef<boolean>
  itemLabel(item: PaginationViewItem): string | undefined
  register(element: HTMLElement, item: PaginationViewItem): void
}
const key = Symbol('SectilePaginationRoot')

export const PaginationRoot = defineComponent({
  name: 'SectilePaginationRoot', inheritAttrs: false,
  props: {
    total: { type: [Number, null] as PropType<number | null>, required: true },
    pageCount: { type: Number, default: undefined }, ended: { type: Boolean, default: undefined },
    firstPage: { type: Number, default: undefined }, loading: { type: Boolean, default: false },
    modelValue: { type: Number, default: undefined }, defaultValue: { type: Number, default: 1 },
    itemsPerPage: { type: Number, default: undefined }, defaultItemsPerPage: { type: Number, default: 10 },
    siblingCount: { type: Number, default: 1 }, showEdges: { type: Boolean, default: true },
    showControls: { type: Boolean, default: true }, disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false }, label: { type: String, default: 'Pagination' },
    getPageLabel: { type: Function as PropType<PaginationPageLabelResolver>, default: undefined },
    getControlLabel: { type: Function as PropType<PaginationControlLabelResolver>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'nav' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: number): boolean => true,
    'update:itemsPerPage': (_value: number): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: PaginationRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const element = shallowRef<HTMLElement>()
    const connection = shallowRef<PaginationConnection>()
    const localPage = shallowRef(props.modelValue ?? props.defaultValue)
    const localItemsPerPage = shallowRef(props.itemsPerPage ?? props.defaultItemsPerPage)
    const pageControlled = useControlledStateInvariant('PaginationRoot', 'modelValue', () => props.modelValue)
    const sizeControlled = useControlledStateInvariant('PaginationRoot', 'itemsPerPage', () => props.itemsPerPage)
    const effectiveItemsPerPage = computed(() => props.itemsPerPage ?? localItemsPerPage.value)
    /** What the list tells about its length, and how much of it the pager shows. */
    const list = computed(() => ({
      total: props.total,
      ...(props.pageCount === undefined ? {} : { pageCount: props.pageCount }),
      ...(props.ended === undefined ? {} : { ended: props.ended }),
      ...(props.firstPage === undefined ? {} : { firstPage: props.firstPage }),
      siblingCount: props.siblingCount, showEdges: props.showEdges, showControls: props.showControls,
    }))
    /** All but the page: another one of these needs another connection. */
    const configuration = computed(() => ({
      ...list.value, itemsPerPage: effectiveItemsPerPage.value,
      disabled: props.disabled, readOnly: props.readonly, label: props.label,
      ...(props.getPageLabel === undefined ? {} : { getPageLabel: props.getPageLabel }),
      ...(props.getControlLabel === undefined ? {} : { getControlLabel: props.getControlLabel }),
    }))
    const shownPage = (page: number, from?: number): number =>
      reconcilePaginationPage({ ...list.value, itemsPerPage: effectiveItemsPerPage.value }, page, from)
    const effectivePage = computed(() => shownPage(props.modelValue ?? localPage.value))
    const view = computed(() => {
      const result = getPaginationView({ ...list.value, page: effectivePage.value, itemsPerPage: effectiveItemsPerPage.value })
      if (!result.ok) throw new TypeError(result.error.message)
      return result.value
    })
    const state = computed<PaginationRootSlotProps>(() => Object.freeze({
      page: effectivePage.value,
      itemsPerPage: effectiveItemsPerPage.value,
      pageCount: view.value.pageCount, range: view.value.range, items: view.value.items,
    }))
    const connect = (): void => replaceConnection(() => {
      const formerItemsPerPage = connection.value?.getSnapshot().state.itemsPerPage
      connection.value?.disconnect()
      if (element.value === undefined) return
      const { itemsPerPage, ...configured } = configuration.value
      const requestedPage = props.modelValue ?? localPage.value
      // An owner gives a page of the size it is given with. A page of its own keeps its first item in view.
      const page = shownPage(requestedPage, pageControlled ? undefined : formerItemsPerPage)
      localPage.value = page
      localItemsPerPage.value = itemsPerPage
      if (requestedPage !== page) emit('update:modelValue', page)
      connection.value = createPagination({
        root: element.value, ...configured, loading: props.loading,
        ...(pageControlled ? { page } : { defaultPage: page }),
        ...(sizeControlled ? { itemsPerPage } : { defaultItemsPerPage: itemsPerPage }),
        onPageChange: (page) => { localPage.value = page; emit('update:modelValue', page) },
        onItemsPerPageChange: (value) => { localItemsPerPage.value = value; emit('update:itemsPerPage', value) },
        onUpdate: () => refreshItems(),
      })
      refreshItems()
    })
    const refreshItems = (): void => {
      if (element.value === undefined || connection.value === undefined) return
      const rendered = element.value.querySelectorAll<HTMLElement>('[data-sectile-pagination-index]')
      const items = connection.value.getItems()
      rendered.forEach((node) => {
        const index = Number(node.dataset['sectilePaginationIndex'])
        const item = items[index]
        if (item !== undefined) connection.value?.setItemAttributes(node, item)
      })
    }
    const register = (node: HTMLElement, item: PaginationViewItem): void => connection.value?.setItemAttributes(node, item)
    provide<PaginationContext>(key, {
      state, disabled: computed(() => props.disabled), readonly: computed(() => props.readonly), register,
      itemLabel: item => getPaginationItemLabel(item, props.getPageLabel, props.getControlLabel),
    })
    onMounted(connect); onBeforeUnmount(() => connection.value?.disconnect())
    // One watcher for both, so that a page is never read against the list or the size of another moment.
    watch([configuration, () => props.modelValue], ([next], [former]) => {
      if (next !== former) { connect(); return }
      if (connection.value === undefined) return
      const result = connection.value.syncControlledValues({
        ...(pageControlled ? { page: props.modelValue as number } : {}),
        ...(sizeControlled ? { itemsPerPage: props.itemsPerPage as number } : {}),
      })
      if (!result.ok) throw new TypeError(result.error.message)
      refreshItems()
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { element.value = node instanceof HTMLElement ? node : undefined },
      ...getPaginationRootAttributes({ label: props.label, disabled: props.disabled, loading: props.loading }), 'data-scope': 'pagination', 'data-part': 'root',
      'data-disabled': props.disabled ? '' : undefined, 'data-readonly': props.readonly ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type PaginationValueChangeHandler = (value: number) => void

export type PaginationItemsPerPageChangeHandler = (value: number) => void

export const PaginationItem = defineComponent({
  name: 'SectilePaginationItem', inheritAttrs: false,
  props: {
    item: { type: Object as PropType<PaginationViewItem>, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{ default: (props: PaginationItemSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PaginationItem')
    const selected = computed(() => props.item.type === 'page' && props.item.page === root.state.value.page)
    const disabled = computed(() => root.disabled.value || (props.item.type === 'control' && props.item.disabled))
    return (): VNodeChild => {
      const projected = getPaginationItemAttributes({ item: props.item, disabled: root.disabled.value, selected: selected.value })
      return renderNamedPart(props, mergeProps(attrs, {
        elementRef: (node: unknown) => {
          if (!(node instanceof HTMLElement)) return
          const item = props.item
          root.register(node, item.type === 'page' && item.selected !== selected.value ? { ...item, selected: selected.value } : item)
        },
        type: props.as === 'button' ? 'button' : undefined,
        'data-sectile-pagination-index': root.state.value.items.indexOf(props.item),
        'data-scope': 'pagination', 'data-part': props.item.type,
        'data-selected': selected.value ? '' : undefined,
        ...projected,
        // A boundary control reports `aria-disabled` and stays focusable; only a disabled pagination is natively disabled.
        disabled: props.as === 'button' ? root.disabled.value : undefined,
      }), { default: () => slots['default']?.({ item: props.item, selected: selected.value, disabled: disabled.value }) ?? [] },
      () => root.itemLabel(props.item))
    }
  },
})

function control(control: PaginationControl) {
  return defineComponent({
    name: `SectilePagination${control}`, inheritAttrs: false,
    props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: () => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(control)
      const item = computed(() => root.state.value.items.find((candidate) => candidate.type === 'control' && candidate.control === control))
      return (): VNodeChild => item.value === undefined ? null : h(PaginationItem as Component, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, item: item.value,
      }), { default: slots['default'] })
    },
  })
}

export const PaginationFirst = control('first-page')
export const PaginationPrevious = control('previous-page')
export const PaginationNext = control('next-page')
export const PaginationLast = control('last-page')

function useRoot(part: string): PaginationContext {
  const root = inject<PaginationContext>(key)
  if (root === undefined) throw new TypeError(`${part} must be used inside PaginationRoot.`)
  return root
}
