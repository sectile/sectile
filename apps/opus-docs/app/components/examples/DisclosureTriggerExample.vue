<script setup lang="ts">
import { Keyboard } from "@lucide/vue";
</script>

<template>
  <UIDisclosure>
    <UIDisclosureTrigger size="sm" variant="outline" :icon="Keyboard">키보드 단축키</UIDisclosureTrigger>
    <UIDisclosureContent>
      <WireframePlaceholder block size="lg" />
    </UIDisclosureContent>
  </UIDisclosure>
</template>
