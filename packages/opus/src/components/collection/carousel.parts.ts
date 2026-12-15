import { CarouselNext, CarouselPrevious } from '@sectile/vue/carousel'
import type { WithControlSize } from '../shared/control.style'
import { NextIcon, PreviousIcon } from '../shared/icons'
import { messageText } from '../shared/opus.messages'
import { iconButtonPart } from '../button/icon-button.composition'
import { collectionMessages } from './collection.messages'

export const UICarouselPrevious: WithControlSize<typeof CarouselPrevious> = iconButtonPart(CarouselPrevious, PreviousIcon, messageText('collection', collectionMessages, 'previousSlide'))
export const UICarouselNext: WithControlSize<typeof CarouselNext> = iconButtonPart(CarouselNext, NextIcon, messageText('collection', collectionMessages, 'nextSlide'))
