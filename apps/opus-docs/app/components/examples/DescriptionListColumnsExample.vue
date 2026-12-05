<script setup lang="ts">
withDefaults(defineProps<{ columns?: 1 | 2 | 3 | 4 }>(), { columns: 4 });

const shipment = [
  { id: "method", label: "배송 방식", value: "택배" },
  { id: "fee", label: "기본 배송비", value: "3,000원" },
  { id: "surcharge", label: "제주 추가 배송비", value: "5,000원" },
  { id: "free-shipping", label: "무료 배송 기준", value: "50,000원 이상" },
  { id: "note", label: "배송 안내", value: "도서산간 지역은 주문 단계에서 배송비를 확인할 수 있습니다.", fullWidth: true },
];
</script>

<template>
  <UIDescriptionList :items="shipment" layout="stacked" density="compact" :columns />
</template>
