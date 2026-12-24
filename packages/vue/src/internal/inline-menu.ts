/** Roots of the menus that are part of the page: they are always open and register no layer. */
import {
  defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, shallowRef, watch,
  type SlotsType, type VNodeChild,
} from 'vue'
import { replaceConnection } from '@sectile/dom/connection'
import { getMenuRootAttributes, type MenuConnection } from '@sectile/dom/menu'
import type { Result } from '@sectile/core/result'
import { Primitive } from '../primitive.js'
import { useInlineLifecycle } from './inline-lifecycle.js'
import { providePortalMove } from './portal-move.js'
import {
  menuModelProps, menuPartProps, useMenuModel,
  type MenuHostOptions, type MenuRootSlotProps, type NavigationMenuRootProps,
} from './menu-context.js'

export const inlineMenuProps = { ...menuModelProps, ...menuPartProps } as const
export const navigationMenuProps = { ...inlineMenuProps, current: { type: String, default: undefined } } as const
const inlineMenuEmits = { 'update:open': (_value: boolean): boolean => true, invoke: (_value: string): boolean => true }
const names = { menu: 'SectileMenuRoot', menubar: 'SectileMenubarRoot', 'navigation-menu': 'SectileNavigationMenuRoot' } as const

export interface InlineMenuOptions extends MenuHostOptions {
  readonly root: HTMLElement
  readonly onOpenChange: (open: boolean) => void
  readonly onInvoke: (id: string) => void
  readonly onUpdate: () => void
}

/** `create` arrives as a value so that one menu kind does not carry the others' connections. */
export function createInlineMenuRoot<Props extends typeof inlineMenuProps | typeof navigationMenuProps, Code extends string>(
  kind: keyof typeof names,
  rootProps: Props,
  create: (options: InlineMenuOptions) => Result<MenuConnection<string>, Code>,
) {
  return defineComponent({
    name: names[kind],
    inheritAttrs: false,
    props: rootProps,
    emits: inlineMenuEmits,
    slots: Object as SlotsType<{ default: (props: MenuRootSlotProps) => VNodeChild }>,
    setup(rawProps, { attrs, emit, slots }) {
      const props = rawProps as unknown as NavigationMenuRootProps
      const root = shallowRef<HTMLElement>()
      const connection = shallowRef<MenuConnection<string>>()
      providePortalMove(() => connection.value)
      const lifecycle = useInlineLifecycle({
        connection, connect: () => { connect() }, refresh: () => { menu.publish() },
      })
      const menu = useMenuModel(props, {
        kind, active: lifecycle.active, open: () => true,
        ...(kind === 'navigation-menu' ? { current: () => props.current } : {}),
      })
      const disconnect = (): void => {
        const owner = connection.value
        connection.value = undefined
        menu.release()
        owner?.disconnect()
      }
      const connect = (): void => replaceConnection(() => {
        disconnect()
        const element = root.value
        if (element === undefined) return
        connection.value = menu.connect(element, (options) => create({
          ...options, root: element,
          onOpenChange: (value) => { emit('update:open', value) },
          onInvoke: (value) => { emit('invoke', value) },
          onUpdate: () => { menu.publish(); lifecycle.update() },
        }))
        lifecycle.update()
      })
      let mounted = false
      let connectScheduled = false
      const registerRoot = (element?: HTMLElement): void => {
        if (root.value === element) return
        root.value = element
        if (element === undefined) { disconnect(); return }
        if (!mounted || connectScheduled) return
        if (!lifecycle.availability.value) { lifecycle.invalidate(); return }
        connectScheduled = true
        void nextTick(() => {
          connectScheduled = false
          if (mounted) lifecycle.reconnect()
        })
      }
      onMounted(() => { mounted = true; lifecycle.reconnect() })
      onBeforeUnmount(() => { mounted = false; disconnect() })
      watch(menu.sources, () => { menu.project(); lifecycle.reconnect() })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { registerRoot(node instanceof HTMLElement ? node : undefined) },
        ...getMenuRootAttributes({
          kind, direction: menu.context.direction.value, disabled: menu.state.disabled,
          ...(props.label === undefined ? {} : { label: props.label }),
        }),
        ...(!lifecycle.active.value ? { hidden: true, inert: true, 'aria-hidden': 'true' } : {}),
        'data-scope': kind, 'data-part': 'root', 'data-state': 'open',
      }), { default: () => slots['default']?.(menu.state) })
    },
  })
}
