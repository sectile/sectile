<script setup lang="ts">
import { ref, shallowRef } from "vue";
import Example, { initialLatest } from "../sources/chart-live-series.vue";

const latest = shallowRef(initialLatest);

const updateLabel = ref("초기 관측");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:update-label="updateLabel" v-model:latest-reading="latest" />
    <template #footer>
      <output aria-live="off">{{ updateLabel }}, 관측 #{{ latest.id + 1 }} ({{ latest.count }}건)</output>
    </template>
  </PlaygroundExample>
</template>
