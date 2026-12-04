<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";
import { ref } from "vue";

type Reply = CommandPaletteItem & { readonly text: string };

const query = ref("");

const draft = defineModel<string>("draft", { default: "" });

const groups: readonly CommandPaletteGroup<Reply>[] = [
  {
    id: "shipping", label: "배송 안내", items: [
      { id: "tracking", label: "배송 조회 안내", description: "운송장 확인 위치 안내", text: "주문 상세의 배송 조회에서 운송장 번호와 현재 배송 상태를 확인하실 수 있습니다." },
      { id: "delay", label: "배송 지연 안내", description: "예정일이 지난 주문에 답변", text: "배송이 늦어져 죄송합니다. 택배사에 배송 상황을 확인한 뒤 다시 안내드리겠습니다." },
      { id: "address", label: "배송지 변경 안내", description: "출고 전 주소 변경 방법 안내", text: "출고 전이라면 주문 상세에서 배송지를 변경하실 수 있습니다." },
    ],
  },
  {
    id: "returns", label: "교환과 환불", items: [
      { id: "exchange", label: "교환 접수 안내", description: "교환 신청 위치 안내", text: "주문 상세에서 교환을 신청해 주세요. 접수 후 회수 일정을 안내드리겠습니다." },
      { id: "pickup", label: "반품 회수 안내", description: "상품 포장 방법 안내", text: "상품과 구성품을 함께 포장해 주세요. 회수 일정에 맞춰 기사님이 방문합니다." },
      { id: "refund", label: "환불 일정 안내", description: "결제 수단별 처리 기간 안내", text: "반품 확인 후 기존 결제 수단으로 환불됩니다. 결제 수단에 따라 반영까지 며칠 걸릴 수 있습니다." },
    ],
  },
];

</script>

<template>
  <UICommandPalette v-model="query" class="reply-palette" :groups="groups" label="답변 문구 검색"
    placeholder="배송, 교환 또는 환불 검색" @select="({ value }) => draft = value.text" />
</template>

<style scoped>
.reply-palette { inline-size: min(100%, 46rem); }
</style>
