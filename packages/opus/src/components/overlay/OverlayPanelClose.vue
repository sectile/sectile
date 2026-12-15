<script setup lang="ts">
import { CloseIcon } from '../shared/icons'
import type { Component } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { overlayMessages } from './overlay.messages'

defineProps<{ part: Component; label?: string | undefined; disabled?: boolean }>()
const messages = useMessages('overlay', overlayMessages)
</script>

<template>
  <component :is="part" as-child>
    <UIButton class="opus-dialog__close" size="sm" variant="ghost" layout="surface" :label="label ?? messages.close" :disabled="disabled">
      <template #leading><CloseIcon /></template>
    </UIButton>
  </component>
</template>
