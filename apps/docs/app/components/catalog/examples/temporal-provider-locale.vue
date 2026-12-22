<script setup lang="ts">
import { ref } from 'vue'
import Example, { locales } from '../sources/temporal-provider-locale.vue'

const locale = ref<string | null>(locales[0].value)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="표시 로캘">
        <UISelect v-model="locale" :options="locales" size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
    </template>
    <Example :locale />
  </InternalExample>
</template>
