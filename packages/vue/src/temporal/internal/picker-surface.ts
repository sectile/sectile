/**
 * Where a picker shows its calendar. The picker owns the control and the inputs; its surface decides what the calendar
 * is mounted in and when there is a connection to it. This one is part of the page.
 */
import { shallowRef, type Ref } from 'vue'
import { connectCalendar, type CalendarCellUnit, type CalendarGridController, type DateValue } from '@sectile/dom/temporal/calendar'
import type { LayerCloseReason } from '@sectile/dom/temporal/date-picker'
import { provideHostLayerParent } from '../../host-provider.js'
import { useConnectedElements, type ElementRegistry } from '../../internal/element-connection.js'
import type { OverlayRoot } from '../../overlay/overlay-root.js'
import type { PickerConnection, PickerController, PickerFamilyCapability } from '../temporal.capability.js'

/** What an element shows as a cell. The object stays the same for as long as the element shows it. */
export interface PickerCellPlace {
  readonly date: DateValue
  readonly unit: CalendarCellUnit
}

export interface PickerSurfaceFamily {
  readonly scope: string
  readonly disabled: () => boolean
  readonly controller: () => PickerController
  readonly connect: PickerFamilyCapability<string>['connect']
  /** Gives the control the open state of its owner, together with all other values that the owner holds. */
  readonly passOpen: () => void
  /** Hears each open state of the popup, also of one that no connection opened or closed. */
  readonly takeOpen: (open: boolean) => void
}

export type PickerSurfacePart = 'anchor' | 'grid' | 'trigger'

export interface PickerContentBinding {
  /** False while the content is not rendered. */
  rendered(): boolean
  readonly elementRef: (node: HTMLElement | undefined) => void
  /** Read while rendering. */
  attributes(): Record<string, unknown>
}

export interface PickerSurface {
  readonly active: Readonly<Ref<boolean>>
  readonly open: Readonly<Ref<boolean>>
  /** Absent for a calendar that is part of the page. */
  readonly overlay?: OverlayRoot
  readonly cells: ElementRegistry<PickerCellPlace>
  connection(): PickerConnection | undefined
  register(part: PickerSurfacePart, element: HTMLElement | undefined): void
  /** Call during the setup of the Content part. */
  useContent(): PickerContentBinding
  /** Opens or closes from a trigger that no connection listens to. */
  toggle(event: MouseEvent): void
  /** Starts anew with this open state, as the reset of a form does. */
  reset(open: boolean): void
  requestClose(reason?: LayerCloseReason): void
}

export const bindCell = (connection: PickerConnection, element: HTMLElement, { date, unit }: PickerCellPlace): void => {
  connection.setCellAttributes(element, date, unit)
}
export const freeCell = (connection: PickerConnection, element: HTMLElement): void => { connection.releaseCell(element) }

export function useInlinePicker({ scope, controller }: PickerSurfaceFamily): PickerSurface {
  const grid = shallowRef<HTMLElement>(), open = shallowRef(true)
  const { active, current, registry } = useConnectedElements(
    // The types of a kind end at its capability, and the connection takes any of them.
    () => grid.value, (element) => connectCalendar({ controller: controller() as unknown as CalendarGridController, grid: element }) as unknown as PickerConnection,
  )
  return {
    active, open, connection: current,
    cells: registry(bindCell, freeCell),
    register: (part, element) => { if (part === 'grid') grid.value = element },
    useContent: () => {
      const element = shallowRef<HTMLElement>()
      provideHostLayerParent({ element, open, inline: open, presentation: shallowRef(), active })
      return {
        rendered: () => true,
        elementRef: (node) => { element.value = node },
        attributes: () => ({
          role: 'group', hidden: !active.value,
          ...(active.value ? {} : { inert: true, 'aria-hidden': 'true' }),
          'data-scope': scope, 'data-part': 'content', 'data-state': 'open',
        }),
      }
    },
    toggle: () => {},
    reset: () => {},
    requestClose: () => {},
  }
}
