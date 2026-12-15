<script setup lang="ts">
import { CarouselPause, type CarouselPartProps } from '@sectile/vue/carousel'
import UIIconButton from '../button/UIIconButton.vue'
import { definedProps } from '../shared/control.attributes'
import { PauseIcon, PlayIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { collectionMessages } from './collection.messages'

const props = defineProps<CarouselPartProps>()
const messages = useMessages('collection', collectionMessages)
</script>

<template>
  <CarouselPause v-if="props.as || props.asChild || $slots['default']" v-bind="definedProps(props)" v-slot="state">
    <slot v-bind="state" />
  </CarouselPause>
  <CarouselPause v-else as-child v-slot="{ paused }">
    <UIIconButton shape="circle" size="sm" variant="outline" :icon="paused ? PlayIcon : PauseIcon" :label="paused ? messages.startAutoplay : messages.pauseAutoplay" />
  </CarouselPause>
</template>
