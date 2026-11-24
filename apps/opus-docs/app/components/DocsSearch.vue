<script setup lang="ts">
import { UIAnchor, UIButton, UIDialog, UIInput } from "@connextable/ui";
import { Search } from "@lucide/vue";
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from "vue";
import { guidePages } from "#shared/guide-pages";
import { apiGroups, publicApiPath } from "~/data/public-api";
import { items } from "virtual:public-api";

const { guides } = defineProps<{ guides: Iterable<{ path: string; title: string; description?: string }> }>();
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s_.-]+/gu, "");
const kinds = new Map(apiGroups.map(group => [group.id, group.title]));
const candidates = [
  ...guidePages.map(guide => ({ ...guide, category: "가이드", description: "" })),
  ...Array.from(guides, guide => ({ ...guide, category: "사용법" })),
  ...items.map(item => ({ title: item.name, path: publicApiPath(item.slug), category: kinds.get(item.kind), description: "" })),
].map(item => ({ ...item, name: normalize(item.title), text: normalize(item.description ?? "") }));

const open = ref(false);
const query = ref("");
const searchRegion = useTemplateRef<HTMLDivElement>("searchRegion");
const resultsList = useTemplateRef("resultsList");
const router = useRouter();
const results = computed(() => {
  const term = normalize(query.value);
  if (!term) return [];
  return candidates.flatMap(item => {
    if (item.name === term) return [{ item, score: 0 }];
    if (item.name.startsWith(term)) return [{ item, score: 1 }];
    if (item.name.includes(term)) return [{ item, score: 2 }];
    return item.text.includes(term) ? [{ item, score: 3 }] : [];
  }).sort((a, b) => a.score - b.score).slice(0, 16).map(({ item }) => item);
});

function shortcut(event: KeyboardEvent) {
  if (event.isComposing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
  event.preventDefault();
  open.value = true;
}
onMounted(() => window.addEventListener("keydown", shortcut));
onUnmounted(() => window.removeEventListener("keydown", shortcut));
watch(open, value => { if (!value) query.value = ""; });

function selectFirst(event: KeyboardEvent) {
  if (event.isComposing || !results.value[0]) return;
  event.preventDefault();
  void router.push(results.value[0].path);
  open.value = false;
}
</script>

<template>
  <UIDialog v-model:open="open" title="문서 검색" panel-class="docs-search-panel" close-label="검색 닫기"
    :initial-focus="searchRegion?.querySelector<HTMLInputElement>('[role=searchbox]') ?? undefined">
    <template #trigger>
      <UIButton size="sm" variant="ghost" :icon="Search" label="문서 검색" title="문서 검색 (Ctrl/⌘ K)">
        <span class="docs-search-label">검색</span>
      </UIButton>
    </template>
    <template #body>
      <div ref="searchRegion" role="search" aria-label="문서" class="docs-search">
        <UIInput v-model="query" size="sm" variant="outline" label="검색어" placeholder="컴포넌트, 가이드, API 검색"
          role="searchbox" autocomplete="off" clearable clear-label="검색어 지우기"
          @keydown.enter="selectFirst" @keydown.down.prevent="resultsList?.querySelector('a')?.focus()" />
        <p v-if="query.trim() && !results.length" role="status">검색 결과가 없습니다.</p>
        <ul v-if="results.length" ref="resultsList" role="list" aria-label="검색 결과" class="ui-scrollbar">
          <li v-for="result in results" :key="result.path">
            <UIAnchor :to="result.path" @click="open = false">
              <span>{{ result.title }}</span>
              <small>{{ result.category }}</small>
            </UIAnchor>
          </li>
        </ul>
      </div>
    </template>
  </UIDialog>
</template>

<style>
.docs-search-panel { inline-size: min(34rem, calc(100vi - 2rem)); }
</style>

<style scoped>
.docs-search { display: grid; gap: var(--ui-space-sm); }
.docs-search p { margin: 0; color: var(--ui-color-text-muted); }
.docs-search ul { max-block-size: 45dvh; margin: 0; padding: 0; overflow: auto; list-style: none; }
.docs-search a {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-control-radius);
  color: var(--ui-color-text);
  overflow-wrap: anywhere;
}
.docs-search a:is(:hover, :focus-visible) { background: var(--ui-color-surface-hover); }
.docs-search small { flex: none; color: var(--ui-color-text-muted); }

@media (width <= 36rem) {
  .docs-search-label { display: none; }
}
</style>
