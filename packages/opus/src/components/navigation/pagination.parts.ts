import { FirstIcon, LastIcon, NextIcon, PreviousIcon } from '../shared/icons'
import { PaginationFirst, PaginationLast, PaginationNext, PaginationPrevious, type PaginationControlLabelResolver } from '@sectile/vue/pagination'
import type { UIButtonProps } from '../button/UIButton.vue'
import { messageText } from '../shared/opus.messages'
import type { WithControlSize } from '../shared/control.style'
import { iconButtonPart } from '../button/icon-button.composition'
import { navigationMessages } from './navigation.messages'

export const paginationControlMessages = {
  'first-page': 'firstPage',
  'previous-page': 'previousPage',
  'next-page': 'nextPage',
  'last-page': 'lastPage',
} as const satisfies Record<Parameters<PaginationControlLabelResolver>[0], string>

const appearance = { variant: 'ghost', layout: 'neutral-icon' } satisfies Pick<UIButtonProps, 'variant' | 'layout'>

export const UIPaginationFirst: WithControlSize<typeof PaginationFirst> = iconButtonPart(PaginationFirst, FirstIcon, messageText('navigation', navigationMessages, 'firstPage'), appearance)
export const UIPaginationPrevious: WithControlSize<typeof PaginationPrevious> = iconButtonPart(PaginationPrevious, PreviousIcon, messageText('navigation', navigationMessages, 'previousPage'), appearance)
export const UIPaginationNext: WithControlSize<typeof PaginationNext> = iconButtonPart(PaginationNext, NextIcon, messageText('navigation', navigationMessages, 'nextPage'), appearance)
export const UIPaginationLast: WithControlSize<typeof PaginationLast> = iconButtonPart(PaginationLast, LastIcon, messageText('navigation', navigationMessages, 'lastPage'), appearance)
