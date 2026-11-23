<script setup lang="ts">
import { UIListbox } from "@connextable/ui";
import { CircleCheck } from "@lucide/vue";
import { ref } from "vue";

const items = ["최근 수정", "이름", "생성일"];

const selected = ref("최근 수정");
</script>

<template>
  <UIListbox v-model="selected" :items="items" :indicator-icon="CircleCheck" label="정렬 기준" />
</template>
