<script setup lang="ts">
import { UIAccordion } from "@connextable/ui";

const questions = [
  { value: "delivery", label: "배송", description: "출고 후 영업일 기준 1~2일 소요됩니다." },
  { value: "returns", label: "반품", description: "미개봉 상품은 수령 후 7일 이내 반품할 수 있습니다." },
];
</script>

<template>
  <UIAccordion :items="questions" type="multiple" />
</template>
