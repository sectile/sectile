<script setup lang="ts">
import { ref } from "vue";

const locales = [
  { value: "ko-KR-u-hc-h23", label: "한국어 (24시간제)" },
  { value: "en-US-u-hc-h12", label: "미국 영어 (12시간제)" },
] as const;
const locale = ref<string | null>(locales[0].value);
const date = ref({ year: 2026, month: 8, day: 22 });
const time = ref({ hour: 17, minute: 30, second: 0, millisecond: 0 });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="표시 로캘">
        <UISelect v-model="locale" :options="locales" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <div class="ui-field">
      <UITemporalProvider :formatting="{ locale: locale ?? locales[0].value }">
        <div class="locale-example__row">
          <UIDateField v-model="date" label="예약 날짜" />
          <UITimeField v-model="time" label="예약 시간" />
        </div>
      </UITemporalProvider>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.locale-example__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
}
</style>
