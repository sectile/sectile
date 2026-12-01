<script setup lang="ts">
import {
  defineComponentHandlers,
  StatusBar as UIStatusBar,
  StatusBarButton as UIStatusBarButton,
  StatusBarProgress as UIStatusBarProgress,
} from "@connextable/ui";
import { ref } from "vue";

const total = 6;
const completed = ref<number | null>(null);

const advanceHandlers = defineComponentHandlers("StatusBarButton", {
  onClick() {
    completed.value = completed.value === total ? null : (completed.value ?? 0) + 1;
  },
});
</script>

<template>
  <UIStatusBar>
    <template #leading>
      <UIStatusBarProgress label="페이지 처리" :value="completed" :max="total" />
    </template>
    <template #trailing>
      <UIStatusBarButton :label="completed === total ? '초기화' : '한 페이지 처리'" v-bind="advanceHandlers" />
    </template>
  </UIStatusBar>
</template>
