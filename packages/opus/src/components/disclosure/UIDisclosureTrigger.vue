<script setup lang="ts">
import { DisclosureTrigger } from "@sectile/vue/disclosure";
import type { Component } from "vue";
import UIButton from "../button/UIButton.vue";
import type { ControlSize } from "../shared/control-recipes";
import UIOpeningIcon from "../shared/UIOpeningIcon.vue";

defineProps<{
  size?: ControlSize;
  variant?: "solid" | "soft" | "outline" | "ghost";
  icon?: Component;
  loading?: boolean;
}>();
</script>

<template>
  <DisclosureTrigger as-child v-slot="state">
    <UIButton class="ui-disclosure-trigger ui-opening-trigger" :size="size" :variant="variant" :icon="icon" :loading="loading">
      <slot v-bind="state" />
      <template #trailing><UIOpeningIcon /></template>
    </UIButton>
  </DisclosureTrigger>
</template>
