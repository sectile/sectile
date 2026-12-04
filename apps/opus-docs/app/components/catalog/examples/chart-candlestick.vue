<script setup lang="ts">
import { shallowRef } from "vue";
import Example, { initialLatest, format } from "../sources/chart-candlestick.vue";

const latest = shallowRef(initialLatest);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:latest-reading="latest" />
    <template #footer>
      <output aria-live="off">
        <strong>{{ format.format(latest.date) }}</strong> 시가 {{ latest.open }}, 고가 {{ latest.high }}, 저가 {{ latest.low }}, 종가 {{ latest.close }}
      </output>
    </template>
  </PlaygroundExample>
</template>
