import { FirstIcon, LastIcon, NextIcon, PreviousIcon } from '../shared/icons'
import { PaginationFirst, PaginationLast, PaginationNext, PaginationPrevious, type PaginationControlLabelResolver } from '@sectile/vue/pagination'
import { inject, type InjectionKey } from 'vue'
import type { UIButtonProps } from '../button/UIButton.vue'
import { messageText } from '../shared/opus.messages'
import type { ControlSize, WithControlSize } from '../shared/control.style'
import { iconButtonPart } from '../button/icon-button.composition'
import { navigationMessages } from './navigation.messages'

export const paginationControlMessages = {
  'first-page': 'firstPage',
  'previous-page': 'previousPage',
  'next-page': 'nextPage',
  'last-page': 'lastPage',
} as const satisfies Record<Parameters<PaginationControlLabelResolver>[0], string>

/** The size that a pagination was given, for the buttons that the application puts in it. */
export const paginationSizeKey: InjectionKey<() => ControlSize | undefined> = Symbol('UIPaginationSize')

const appearance = {
  variant: 'ghost', layout: 'neutral-icon', useSize: () => inject(paginationSizeKey, () => undefined, false),
} satisfies Pick<UIButtonProps, 'variant' | 'layout'> & { useSize: () => () => ControlSize | undefined }

export const UIPaginationFirst: WithControlSize<typeof PaginationFirst> = iconButtonPart(PaginationFirst, FirstIcon, messageText('navigation', navigationMessages, 'firstPage'), appearance)
export const UIPaginationPrevious: WithControlSize<typeof PaginationPrevious> = iconButtonPart(PaginationPrevious, PreviousIcon, messageText('navigation', navigationMessages, 'previousPage'), appearance)
export const UIPaginationNext: WithControlSize<typeof PaginationNext> = iconButtonPart(PaginationNext, NextIcon, messageText('navigation', navigationMessages, 'nextPage'), appearance)
export const UIPaginationLast: WithControlSize<typeof PaginationLast> = iconButtonPart(PaginationLast, LastIcon, messageText('navigation', navigationMessages, 'lastPage'), appearance)
