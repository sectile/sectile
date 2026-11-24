<script setup lang="ts">
import { UIAnchor, UIButton, UIDialog, UIInput } from "@connextable/ui";
import { BookOpen, Braces, FileText, Search } from "@lucide/vue";
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from "vue";
import { guidePages } from "#shared/guide-pages";
import { apiGroups, publicApiPath } from "~/data/public-api";
import { items } from "virtual:public-api";

const { guides } = defineProps<{ guides: Iterable<{ path: string; title: string; description?: string }> }>();
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s_.-]+/gu, "");
const kinds = new Map(apiGroups.map(group => [group.id, group.title]));
const candidates = [
  ...guidePages.map(guide => ({ ...guide, category: "가이드", description: "", icon: BookOpen })),
  ...Array.from(guides, guide => ({ ...guide, category: "사용법", icon: FileText })),
  ...items.map(item => ({ title: item.name, path: publicApiPath(item.slug), category: kinds.get(item.kind), description: "", icon: Braces })),
].map(item => ({ ...item, name: normalize(item.title), text: normalize(item.description ?? "") }));
const shortcuts = candidates.filter(item => ["/", "/design-system", "/layouts", "/components", "/api"].includes(item.path));

const open = ref(false);
const query = ref("");
const searchRegion = useTemplateRef<HTMLDivElement>("searchRegion");
const resultsList = useTemplateRef<HTMLUListElement>("resultsList");
const router = useRouter();
const searchBox = () => searchRegion.value?.querySelector<HTMLInputElement>('[role="searchbox"]') ?? undefined;
const results = computed(() => {
  const term = normalize(query.value);
  if (!term) return query.value.trim() ? [] : shortcuts;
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

function focusFirst(event: KeyboardEvent) {
  if (event.isComposing || !results.value.length) return;
  event.preventDefault();
  resultsList.value?.querySelector("a")?.focus();
}

function moveResult(event: KeyboardEvent, direction: -1 | 1) {
  const links = Array.from(resultsList.value?.querySelectorAll("a") ?? []);
  const index = links.findIndex(link => link === event.target);
  if (index < 0) return;
  event.preventDefault();
  if (index === 0 && direction === -1) searchBox()?.focus();
  else links[index + direction]?.focus();
}
</script>

<template>
  <UIDialog v-model:open="open" title="문서 검색" panel-class="docs-search-panel" close-label="검색 닫기"
    :initial-focus="searchBox()">
    <template #trigger>
      <UIButton size="sm" variant="ghost" :icon="Search" label="문서 검색" title="문서 검색 (Ctrl/⌘ K)">
        <span class="docs-search-label">검색</span>
      </UIButton>
    </template>
    <template #body>
      <div ref="searchRegion" role="search" aria-label="문서" class="docs-search">
        <UIInput v-model="query" class="docs-search__input" :icon="Search" size="lg" variant="soft"
          label="검색어" placeholder="컴포넌트, 가이드, API 검색"
          role="searchbox" autocomplete="off" clearable clear-label="검색어 지우기"
          @keydown.enter="selectFirst" @keydown.down="focusFirst" />
        <div class="docs-search__results" :data-has-results="results.length > 0 || undefined">
          <p v-if="results.length" class="docs-search__caption">{{ query.trim() ? "검색 결과" : "바로가기" }}</p>
          <ul v-if="results.length" ref="resultsList" role="list" :aria-label="query.trim() ? '검색 결과' : '바로가기'"
            class="ui-scrollbar" @keydown.down="moveResult($event, 1)" @keydown.up="moveResult($event, -1)">
            <li v-for="result in results" :key="result.path">
              <UIAnchor :to="result.path" @click="open = false">
                <component :is="result.icon" class="docs-search__result-icon" aria-hidden="true" />
                <span>{{ result.title }}</span>
                <small>{{ result.category }}</small>
              </UIAnchor>
            </li>
          </ul>
          <p v-else class="docs-search__empty" role="status">검색 결과가 없습니다.</p>
        </div>
      </div>
    </template>
    <template #footer-leading>
      <span class="docs-search__hint"><kbd>↑</kbd><kbd>↓</kbd> 이동</span>
    </template>
    <template #actions>
      <span class="docs-search__hint"><kbd>↵</kbd> 열기</span>
    </template>
  </UIDialog>
</template>

<style>
.docs-search-panel.ui-dialog-panel:not([hidden]) {
  --docs-search-top: clamp(var(--ui-space-lg), 10dvh, 6rem);
  --ui-dialog-padding: var(--ui-space-lg);

  inset: var(--docs-search-top) auto auto 50%;
  translate: -50% 0;
  inline-size: min(44rem, calc(100vi - 2 * var(--ui-space-lg)));
  max-block-size: calc(100dvh - var(--docs-search-top) - var(--ui-space-lg));
}

.docs-search-panel .ui-dialog__body > [data-part="title"]:first-child {
  position: absolute;
  clip-path: inset(50%);
}

.docs-search-panel .ui-dialog__close {
  inset-block-start: calc(var(--ui-dialog-padding) + (var(--ui-control-height-large) - var(--ui-control-height-small)) / 2);
  inset-inline-end: var(--ui-dialog-padding);
}

.docs-search-panel .ui-dialog__footer {
  padding: var(--ui-space-sm) var(--ui-dialog-padding);
  border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
  background: var(--ui-color-surface-muted);
}
</style>

<style scoped>
.docs-search { display: grid; gap: var(--ui-space-lg); }
.docs-search__input { inline-size: calc(100% - var(--ui-control-height-small) - var(--ui-space-sm)); }
.docs-search__results { min-block-size: min(10rem, 28dvh); }
.docs-search__results:not([data-has-results]) { display: grid; place-items: center; }
.docs-search__caption,
.docs-search__empty { margin: 0; color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }
.docs-search__caption { padding: 0 var(--ui-space-sm) var(--ui-space-xs); }
.docs-search ul {
  display: grid;
  gap: var(--ui-space-2xs);
  max-block-size: min(26rem, 52dvh);
  margin: 0 0 var(--ui-space-sm);
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.docs-search a {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--ui-space-md);
  box-sizing: border-box;
  min-block-size: var(--ui-control-height);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-control-radius);
  color: var(--ui-color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.docs-search ul:not(:has(a:is(:hover, :focus-visible))) > li:first-child > a,
.docs-search a:is(:hover, :focus-visible) { background: var(--ui-color-selected); }
.docs-search__result-icon { inline-size: 1rem; block-size: 1rem; color: var(--ui-color-accent); }
.docs-search small { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-metadata); }
.docs-search__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
.docs-search__hint kbd {
  display: grid;
  place-items: center;
  min-inline-size: 1.25rem;
  padding-inline: var(--ui-space-2xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface);
  font: inherit;
}

@media (width <= 36rem) {
  .docs-search-label { display: none; }
}
</style>
