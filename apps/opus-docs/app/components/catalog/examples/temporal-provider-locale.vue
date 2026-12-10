<script setup lang="ts">
import { ref } from "vue";
import Example, { locales } from "../sources/temporal-provider-locale.vue";

const locale = ref<string | null>(locales[0].value);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="표시 로캘">
        <UISelect v-model="locale" :options="locales" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <Example :locale />
  </PlaygroundExample>
</template>
