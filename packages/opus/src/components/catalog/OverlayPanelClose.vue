<script setup lang="ts">
import { X } from "@lucide/vue";
import type { Component } from "vue";
import UIButton from "../button/UIButton.vue";

defineProps<{ part: Component; label: string; disabled?: boolean }>();
</script>

<template>
  <component :is="part" as-child>
    <UIButton class="ui-dialog__close" size="sm" variant="ghost" layout="surface" :label="label" :disabled="disabled">
      <template #leading><X /></template>
    </UIButton>
  </component>
</template>
