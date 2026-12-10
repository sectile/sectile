<script setup lang="ts">
import { Pause, Play } from '@lucide/vue'
import { CarouselPause, type CarouselPartProps } from '@sectile/vue/carousel'
import { computed } from 'vue'
import UIIconButton from '../button/UIIconButton.vue'
import { definedControlAttrs } from '../shared/control.attributes'
import { useLabelLanguage } from '../shared/control-labels'

const props = defineProps<CarouselPartProps>()
const language = useLabelLanguage('ko')
const defaults = {
  ko: { play: '자동 재생 시작', pause: '자동 재생 일시 정지' },
  en: { play: 'Start autoplay', pause: 'Pause autoplay' },
}
const labels = computed(() => defaults[language.value])
</script>

<template>
  <CarouselPause v-if="props.as || props.asChild || $slots['default']" v-bind="definedControlAttrs(props)" v-slot="state">
    <slot v-bind="state" />
  </CarouselPause>
  <CarouselPause v-else as-child v-slot="{ paused }">
    <UIIconButton shape="circle" size="sm" variant="outline" :icon="paused ? Play : Pause" :label="paused ? labels.play : labels.pause" />
  </CarouselPause>
</template>
