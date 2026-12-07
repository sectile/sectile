<script setup lang="ts">
const projectCode = "PRJ-204";
</script>

<template>
  <UICard title="프로젝트 코드" style="inline-size: min(100%, 26rem)">
    <template #actions>
      <UICopyToClipboard :value="projectCode" v-slot="{ action, copied }">
        <UIButton :action="action" size="sm" variant="ghost">{{ copied ? "복사 완료" : "코드 복사" }}</UIButton>
      </UICopyToClipboard>
    </template>

    <code>{{ projectCode }}</code>
  </UICard>
</template>
