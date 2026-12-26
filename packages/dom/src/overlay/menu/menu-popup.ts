/**
 * The popup side of the menu button and context menu: the shared anchored popup, plus hiding of submenus. Inline menus
 * do not import this module, so they carry no layer or placement code.
 */
import type { ReadingDirection } from '../../interaction/keyboard.js'
import type { AnchorElement } from '../../internal/anchor-element.js'
import type { AnchorVisibility } from '../position/anchor-measurement.js'
import { acquireConcealment, type ConcealmentLease } from '../position/concealment.js'
import { createAnchorFocus } from '../host/anchor-focus.js'
import { resolveAnchorVisibility, type AnchorVisibilityState } from '../host/anchor-visibility.js'
import {
  AnchoredPopupHost, anchoredPopupLayer, switchablePlacement,
  type AnchoredPopupContext, type AnchoredPopupLayer, type AnchoredPopupOptions,
} from '../host/anchored-popup.js'
import type { PlacementSwitchable } from '../host/capability.contracts.js'
import { reportLibraryFocusLeave } from '../host/focus-leave.js'

export interface SubmenuHidingContext {
  readonly submenu: HTMLElement
  /** The parent item the submenu is placed against. */
  readonly item: HTMLElement
  /** Measures again; the answer arrives through `visibility`. */
  readonly remeasure: () => void
}

export interface SubmenuHiding {
  visibility(value: AnchorVisibility): void
  /** Shows a hidden submenu and forgets what was seen, as for a close or a released placement. */
  reset(): void
}

export type CreateMenuPopup = (context: AnchoredPopupContext) => MenuPopup

export interface MenuPopupBinding {
  /** Handed to the menu control, which decides whether it has a popup at all. */
  readonly create: CreateMenuPopup
  /** The layer methods of the connection. */
  readonly layer: AnchoredPopupLayer & PlacementSwitchable
}

/** `alignOf` is for a popup whose alignment follows the reading direction. */
export function createMenuPopup(options: AnchoredPopupOptions, alignOf?: AlignOf): MenuPopupBinding {
  let popup: MenuPopup | undefined
  return {
    create: (context) => popup = new MenuPopup(context, options, alignOf),
    layer: { ...anchoredPopupLayer(() => popup), ...switchablePlacement(() => popup) },
  }
}

type AlignOf = (direction: ReadingDirection | undefined) => NonNullable<AnchoredPopupOptions['align']>

/**
 * A submenu only ever hides: closing belongs to the root menu. Focus the user can see keeps it shown, and focus a
 * pointer left inside moves to the parent item and back.
 */
function createSubmenuHiding(root: HTMLElement, { submenu, item, remeasure }: SubmenuHidingContext): SubmenuHiding {
  const focus = createAnchorFocus({ surfaces: () => [submenu], fallback: () => item })
  let state: AnchorVisibilityState | undefined
  let concealment: ConcealmentLease | undefined
  let watched: Document | undefined

  const reveal = (): boolean => {
    if (concealment === undefined) return false
    submenu.removeAttribute('data-anchor-concealed')
    concealment.release()
    concealment = undefined
    return true
  }
  // Focus decides whether it may hide, and moving focus does not move the item.
  const watch = (needed: boolean): void => {
    if (needed === (watched !== undefined)) return
    for (const type of ['focusin', 'focusout']) {
      if (needed) submenu.ownerDocument.addEventListener(type, remeasure, true)
      else watched!.removeEventListener(type, remeasure, true)
    }
    watched = needed ? submenu.ownerDocument : undefined
  }

  return {
    visibility(value) {
      // Under a hidden root the item inherits the hiding; it is judged again when the root returns.
      if (submenu.hidden || root.hidden || root.hasAttribute('data-anchor-concealed')) return
      const visibility = value === 'visible' ? value : 'hidden'
      const decision = resolveAnchorVisibility(state, {
        anchor: item, visibility, policy: 'hide',
        blockers: { focus: visibility !== 'visible' && focus.blocks(), modal: false, modalDescendant: false },
      })
      state = decision.state
      if (decision.action === 'hide') {
        focus.handOff()
        submenu.setAttribute('data-anchor-concealed', '')
        concealment = acquireConcealment(submenu)
        concealment.set(true)
      } else if (decision.action === 'show' && reveal()) focus.restore()
      watch(visibility !== 'visible')
    },
    reset() {
      watch(false)
      state = undefined
      reveal()
    },
  }
}

export class MenuPopup extends AnchoredPopupHost {
  readonly #surface: HTMLElement
  readonly #options: AnchoredPopupOptions
  readonly #alignOf: AlignOf | undefined

  public constructor(context: AnchoredPopupContext, options: AnchoredPopupOptions, alignOf: AlignOf | undefined) {
    super(context, options)
    this.#surface = context.surface
    this.#options = options
    this.#alignOf = alignOf
  }

  /** Takes another reading direction for the place of the popup. */
  public turn(direction: ReadingDirection | undefined): void {
    if (this.#alignOf !== undefined) this.syncPosition({ ...this.#options, align: this.#alignOf(direction) })
  }

  /**
   * Tab from the trigger leaves the menu, which it never enters. The key decides, because a browser that skips buttons
   * may have nowhere to move the focus.
   */
  public leaveFromTrigger(trigger: AnchorElement, event: KeyboardEvent): void {
    reportLibraryFocusLeave(this.layers, this.layerID, { from: trigger, to: trigger, event })
  }

  /** Hiding of one submenu with its parent item; undefined when the menu keeps hidden anchors. */
  public createSubmenuHiding(context: SubmenuHidingContext): SubmenuHiding | undefined {
    return this.#options.whenAnchorHidden === 'keep' ? undefined : createSubmenuHiding(this.#surface, context)
  }
}
