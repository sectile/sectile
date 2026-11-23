<script setup lang="ts">
import { UIToggleGroup } from "@connextable/ui";
const items = ["왼쪽", "가운데", "오른쪽"];
</script>

<template>
  <UIToggleGroup orientation="vertical" :items="items" label="텍스트 정렬" />
</template>
