<script setup lang="ts">
import { Archive, ArchiveRestore, Copy } from "@lucide/vue";
import { ref } from "vue";

const copies = ref<string[]>([]);

const archived = ref(false);
</script>

<template>
  <div class="document-example">
    <strong>11월 정산 보고서</strong>
    <UIBadge>{{ archived ? "보관함" : "작업 목록" }}</UIBadge>
    <UISheet>
      <UISheetTrigger as-child><UIButton variant="outline">보고서 작업</UIButton></UISheetTrigger>
      <UISheetOverlay />
      <UISheetContent size="sm">
        <UISheetTitle>11월 정산 보고서</UISheetTitle>
        <UISheetDescription>보고서를 복제하거나 보관합니다.</UISheetDescription>
        <div class="ui-field">
          <UISheetClose as-child>
            <UIButton :icon="Copy" align="start" variant="ghost" @click="copies.push(`11월 정산 보고서 사본 ${copies.length + 1}`)">
              사본 만들기
            </UIButton>
          </UISheetClose>
          <UISheetClose as-child>
            <UIButton :icon="archived ? ArchiveRestore : Archive" align="start" variant="ghost" @click="archived = !archived">
              {{ archived ? "보관함에서 복원" : "보관함으로 이동" }}
            </UIButton>
          </UISheetClose>
        </div>
      </UISheetContent>
    </UISheet>
  </div>
  <ul v-if="copies.length" aria-label="보고서 사본"><li v-for="copy in copies" :key="copy">{{ copy }}</li></ul>
</template>

<style scoped>
.document-example { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-md); }
</style>
