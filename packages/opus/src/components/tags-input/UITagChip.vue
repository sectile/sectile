<script setup lang="ts">
import { X } from '@lucide/vue'
import { TagsInputItem, TagsInputItemDelete, TagsInputItemText } from '@sectile/vue/tags-input'

defineProps<{ index: number; readonly: boolean }>()
</script>

<template>
  <TagsInputItem :index="index">
    <slot name="leading" />
    <span v-if="$slots['icon']" class="opus-tags-input__tag-icon" aria-hidden="true"><slot name="icon" /></span>
    <TagsInputItemText class="opus-tags-input__text" />
    <TagsInputItemDelete v-if="!readonly">
      <X aria-hidden="true" />
    </TagsInputItemDelete>
  </TagsInputItem>
</template>
