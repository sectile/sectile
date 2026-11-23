<script setup lang="ts">
import { UICascadeSelect } from "@connextable/ui";

const nodes = [{ id: '아시아', parentID: null }, { id: '한국', parentID: '아시아' }, { id: '서울', parentID: '한국' }]
</script>
<template>
  <UICascadeSelect :nodes="nodes" :disabled-items="['서울']" label="지역" placeholder="목적지 선택" />
</template>
