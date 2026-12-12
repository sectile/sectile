import {
  defineComponent,
  h,
  inject,
  type InjectionKey,
  type AllowedComponentProps,
  type Component,
  type ComponentCustomProps,
  type VNodeChild,
  type VNodeProps,
} from 'vue'
import type { TabularLoadStatus } from '@sectile/tabular'
import type { VueProfileController } from './tabular.controller.js'
import type { TabularVirtualBody } from './tabular.parts.js'

export interface TabularAutomaticBodyProps {
  readonly manual?: boolean
  /** Attributes for each automatic row; canonical identity and semantics remain owned. */
  readonly rowAttributes?: Readonly<Record<string, unknown>>
  /**
   * From `useTabularVirtual` (`@sectile/vue/virtual/tabular`): the body renders only the entries of its
   * window, with room for the rest, and the `columns` of a grid row are the columns of the window.
   */
  readonly virtual?: TabularVirtualBody
}

export type TabularPublicProps<Props> = Props & VNodeProps & AllowedComponentProps & ComponentCustomProps

export interface TabularComponent<Props, SlotProps> {
  new (props: TabularPublicProps<Props>): {
    $props: TabularPublicProps<Props>
    $slots: { readonly default?: (props: SlotProps) => VNodeChild }
  }
}

/** What the automatic body knows when it renders a status instead of rows. */
export interface TabularBodyStatusSlotProps {
  readonly status: TabularLoadStatus
}

export interface TabularBodyErrorSlotProps extends TabularBodyStatusSlotProps {
  /** The rejection or timeout the failed request reported. */
  readonly error: unknown
  /** False when the host said asking again cannot help. */
  readonly retryable: boolean
  /** Reissue the current revisions under a new request ID. */
  retry(): void
}

export interface TabularBodyComponent<Props extends { readonly manual?: boolean }, RootSlotProps, BodySlotProps> {
  new <Manual extends boolean = false>(props: Omit<TabularPublicProps<Props>, 'manual'> & { readonly manual?: Manual }): {
    $props: Omit<TabularPublicProps<Props>, 'manual'> & { readonly manual?: Manual }
    $slots: {
      readonly default?: (props: Manual extends true ? RootSlotProps : BodySlotProps) => VNodeChild
      /** Nothing to show yet and a request pending; stale rows stay on screen instead of this. */
      readonly loading?: (props: RootSlotProps & TabularBodyStatusSlotProps) => VNodeChild
      /** Not loaded, no data or no matches: no rows and no request pending or failed. */
      readonly empty?: (props: RootSlotProps & TabularBodyStatusSlotProps) => VNodeChild
      /** A failed request: in place of the rows when none are loaded, above the kept rows otherwise. */
      readonly error?: (props: RootSlotProps & TabularBodyErrorSlotProps) => VNodeChild
      /** One unloaded or evicted range of a window, standing for `count` rows (null while the total is unknown). */
      readonly gap?: (props: { readonly start: number; readonly count: number | null }) => VNodeChild
      /**
       * The content of the detail row of an open leaf row, with that row as the slot's `row`. The automatic body
       * wraps it in the detail row and its one cell; without this slot no detail is rendered.
       */
      readonly detail?: (props: BodySlotProps) => VNodeChild
    }
  }
}

type PartSetup = (this: unknown, props: unknown, context: unknown) => unknown

// Copies a part for one suite so it rejects another controller's Provider. The copy
// keeps the part's options and adds no component instance to repeated rows or cells.
function bindPart(
  part: Component,
  matches: () => boolean,
  message: string,
): Component {
  const options = part as { setup?: PartSetup }
  const setup = options.setup
  if (typeof setup !== 'function') return part
  return {
    ...options,
    setup(this: unknown, props: unknown, context: unknown) {
      if (!matches()) throw new TypeError(message)
      return setup.call(this, props, context)
    },
  } as Component
}

export function createTabularComponentSuite<State, Event, Command>(
  parts: Readonly<Record<string, Component>>,
  controller: VueProfileController<State, Event, Command>,
  cache: WeakMap<object, Readonly<Record<string, Component>>>,
  name: string,
  componentMap: Readonly<Record<string, string>>,
  publicKey: InjectionKey<{ readonly controller: object }>,
): Readonly<Record<string, Component>> {
  const cached = cache.get(controller)
  if (cached !== undefined) return cached
  const runtimeProvider = parts['Provider']
  if (runtimeProvider === undefined) throw new TypeError(`${name} runtime Provider is unavailable.`)
  const Provider = defineComponent({
    name: `Sectile${name}Provider`,
    setup(_props, { slots }) {
      return (): VNodeChild => h(runtimeProvider, { controller }, slots)
    },
  })
  const selected: Record<string, Component> = { Provider }
  // A missing Provider keeps the part's own error; only another controller's Provider is rejected here.
  const matches = () => {
    const context = inject(publicKey, undefined)
    return context === undefined || context.controller === controller
  }
  for (const [publicName, runtimeName] of Object.entries(componentMap)) {
    const component = parts[runtimeName]
    if (component === undefined) throw new TypeError(`${name} runtime ${runtimeName} is unavailable.`)
    selected[publicName] = bindPart(component, matches, `${name}.${publicName} requires its matching ${name}.Provider.`)
  }
  const suite = Object.freeze(selected)
  cache.set(controller, suite)
  return suite
}
