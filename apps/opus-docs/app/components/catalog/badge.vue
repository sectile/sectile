<script setup lang="ts">
import { UIBadge } from "@connextable/ui";
import { Check } from "@lucide/vue";
</script>

<template>
  <UIBadge>PDF</UIBadge>
  <UIBadge tone="warning" dot>검토 대기</UIBadge>
  <UIBadge tone="success" :icon="Check">검토 완료</UIBadge>
</template>
