<script setup lang="ts">
import { ref } from "vue";

const name = ref("워크스페이스 개선");
const channel = ref<string | null>("staging");
const channels = [
  { value: "staging", label: "스테이징" },
  { value: "production", label: "프로덕션" },
];
const details = [
  { id: "name", label: "릴리스 이름", input: true },
  { id: "channel", label: "배포 환경", input: true },
  { id: "status", label: "검토 상태", value: "검토 중", tone: "accent" },
  { id: "version", label: "버전", value: "1.4.0" },
] as const;
</script>

<template>
  <UIDescriptionList :items="details" density="compact" label-width="content" dividers>
    <template #label-name="{ item }">
      {{ item.label }} <span aria-hidden="true">(필수)</span>
    </template>
    <template #value-name="{ id }">
      <UIInput :id="id" v-model="name" required size="sm" />
    </template>
    <template #value-channel="{ id }">
      <UISelect :id="id" v-model="channel" :options="channels" :clearable="false" size="sm" />
    </template>
    <template #value-status="{ item }">
      <UIBadge :tone="item.tone" dot>{{ item.value }}</UIBadge>
    </template>
  </UIDescriptionList>
</template>
