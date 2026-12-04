<script setup lang="ts">
import { ref } from "vue";
import Example from "./sources/rating.vue";

const rating = ref("4");

const readonly = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
    </template>
    <Example v-model:readonly="readonly" v-model:rating="rating" />
    <template #footer><output>{{ rating ? `${rating}점` : "미평가" }}</output></template>
  </PlaygroundExample>
</template>
