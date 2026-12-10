<script setup lang="ts">
import { ref } from "vue";

const query = ref("");
const environments = [
  { id: "production", label: "운영" },
  { id: "stage", label: "검증" },
  { id: "development", label: "개발" },
];
</script>

<template>
  <div class="ui-field">
    <UICombobox
      v-model:input-value="query"
      :items="environments"
      label="실행 환경"
      placeholder="이름으로 검색"
      empty-label="일치하는 환경이 없습니다"
    />
    <UIButton size="sm" variant="ghost" :disabled="!query" @click="query = ''">검색어 지우기</UIButton>
  </div>
</template>
