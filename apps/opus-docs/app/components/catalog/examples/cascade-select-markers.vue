<script setup lang="ts">
import { UICascadeSelect } from "@connextable/ui";
import { ref } from "vue";

const nodes = [{ id: '아시아', parentID: null }, { id: '한국', parentID: '아시아' }, { id: '서울', parentID: '한국' }]

const region = ref<string | null>("서울");
</script>
<template>
  <UICascadeSelect v-model="region" :nodes="nodes" label="지역" placeholder="목적지 선택" />
</template>
