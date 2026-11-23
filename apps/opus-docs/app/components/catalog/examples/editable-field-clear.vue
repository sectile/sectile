<script setup lang="ts">
import { UIEditable, UIFieldClear } from "@connextable/ui";
import { ref } from "vue";

const name = ref("인쇄 작업 안내");
</script>

<template>
  <UIEditable
    v-model="name"
    label="문서 이름"
    placeholder="이름 입력"
    clearable
    clear-label="문서 이름 지우기"
  >
    <template #clear><UIFieldClear text /></template>
  </UIEditable>
</template>
