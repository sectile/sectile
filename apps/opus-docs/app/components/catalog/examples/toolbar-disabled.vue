<script setup lang="ts">
import { UIToolbar, UIToolbarItem } from "@connextable/ui";
import { Bold, Italic, Underline } from "@lucide/vue";
import { ref } from "vue";

const items = ["bold", "italic", "underline"] as const;
const activeItem = ref<string | null>("bold");
</script>

<template>
  <UIToolbar v-model="activeItem" :items="items" :disabled-items="['italic']" label="문단 서식">
    <UIToolbarItem value="bold" label="굵게" :icon="Bold" />
    <UIToolbarItem value="italic" label="기울임" :icon="Italic" />
    <UIToolbarItem value="underline" label="밑줄" :icon="Underline" />
  </UIToolbar>
</template>
