<script setup lang="ts">
import { computed, ref } from "vue";

const choices = ["최근 수정순", "이름순", "생성일순"] as const;
type Sort = (typeof choices)[number];
const chosen = ref<Sort>("최근 수정순");
const documents = [
  { title: "회의록", created: 3, edited: 5 },
  { title: "배포 계획", created: 1, edited: 2 },
  { title: "작업 안내", created: 2, edited: 4 },
];
const visible = computed(() => [...documents].sort((a, b) => {
  if (chosen.value === "이름순") return a.title.localeCompare(b.title, "ko");
  if (chosen.value === "생성일순") return a.created - b.created;
  return b.edited - a.edited;
}));

function choose(value: Sort, close: () => void) {
  chosen.value = value;
  close();
}
</script>

<template>
  <section class="document-list" aria-label="문서 목록">
    <UISheet
      :trigger-label="`정렬 (${chosen})`"
      side="bottom"
      swipe-to-dismiss
      title="문서 정렬"
      description="문서 목록을 정렬할 기준을 선택합니다."
    >
      <template #body="{ close }">
        <div class="sort-options">
          <UIButton
            v-for="choice in choices" :key="choice"
            :variant="choice === chosen ? 'outline' : 'ghost'"
            @click="choose(choice, close)"
          >{{ choice }}</UIButton>
        </div>
      </template>
    </UISheet>
    <ol><li v-for="document in visible" :key="document.title">{{ document.title }}</li></ol>
  </section>
</template>

<style scoped>
.sort-options {
  display: grid;
  gap: var(--ui-space-xs);
}

.sort-options > .ui-button {
  justify-content: start;
}

.document-list { inline-size: min(100%, 18rem); }
.document-list ol { margin-block-start: var(--ui-space-sm); }
</style>
