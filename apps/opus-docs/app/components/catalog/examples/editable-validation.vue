<script setup lang="ts">
import { UIEditable } from "@connextable/ui";
import { ref } from "vue";

const validate = (draft: string) => draft.trim().length >= 3;

const text = ref("제품 설계");
</script>

<template>
  <UIEditable
    v-model="text"
    label="작업 이름"
    placeholder="세 글자 이상"
    :validate="validate"
    invalid-message="세 글자 이상 입력하세요."
    show-actions
  />
</template>
