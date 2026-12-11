<script setup lang="ts">
import { AccordionTrigger, type AccordionPartProps } from '@sectile/vue/accordion'
import type { Component } from 'vue'
import UIButton from '../button/UIButton.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'

defineOptions({ inheritAttrs: false })
const { as, asChild, icon } = defineProps<AccordionPartProps & { icon?: Component | undefined }>()
</script>

<template>
  <AccordionTrigger v-if="as || asChild" v-bind="{ ...$attrs, ...(as === undefined ? {} : { as }) }" :as-child="asChild" v-slot="state">
    <UIItemIcon v-if="icon && !asChild" :icon="icon" />
    <slot v-bind="state" />
  </AccordionTrigger>
  <AccordionTrigger v-else as-child v-slot="state">
    <UIButton v-bind="$attrs" class="opus-expandable-heading opus-opening-trigger" variant="ghost" :icon="icon">
      <slot v-bind="state" />
      <template #trailing><UIOpeningIcon /></template>
    </UIButton>
  </AccordionTrigger>
</template>
