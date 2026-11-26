<script setup lang="ts">
import { Check, ChevronDown, ChevronRight, Info, Search, X } from "@lucide/vue";
import { computed } from "vue";
import { pinkFlower, purpleFlowers } from "~/data/lightbox-media";

const { scene } = defineProps<{ scene: string }>();

type MenuScene = { trigger?: string; search?: string; options: readonly string[] };
const menus: Readonly<Partial<Record<string, MenuScene>>> = {
  "command-palette": { search: "프로젝트", options: ["프로젝트 열기", "프로젝트 만들기", "보관된 프로젝트"] },
  menu: { trigger: "문서 작업", options: ["이름 바꾸기", "복제", "보관"] },
  "menu-button": { trigger: "내보내기", options: ["PDF로 저장", "CSV로 저장", "링크 복사"] },
  "context-menu": { trigger: "검토 메모.md", options: ["열기", "이름 바꾸기", "보관"] },
  menubar: { trigger: "파일　　 편집　　 보기", options: ["새 문서", "열기", "저장"] },
  "navigation-menu": { trigger: "가이드　　 컴포넌트", options: ["Button", "Input", "Select"] },
  "navigation-menu-popover": { trigger: "제품　　 문서", options: ["시작하기", "레이아웃", "API 레퍼런스"] },
  select: { trigger: "실행 환경", options: ["개발", "스테이징", "운영"] },
  combobox: { search: "디자", options: ["디자인", "제품 디자인", "서비스 디자인"] },
  listbox: { options: ["개발", "스테이징", "운영"] },
  "cascade-select": { trigger: "서울 / 중구", options: ["서울", "중구", "명동"] },
  "tree-select": { trigger: "프로젝트", options: ["▾ 문서", "　검토 메모", "▸ 이미지"] },
  "time-picker": { trigger: "09:30", options: ["09:15", "09:30", "09:45"] },
};

const dialogs: Readonly<Partial<Record<string, { title: string; description: string; action: string }>>> = {
  dialog: { title: "11월 판매 정산", description: "12월 5일에 ₩2,480,000 지급 예정", action: "확인" },
  "alert-dialog": { title: "프로젝트를 삭제할까요?", description: "프로젝트와 배포 기록이 영구적으로 삭제됩니다.", action: "삭제" },
  "confirm-provider": { title: "초안을 보관할까요?", description: "검토 메모를 보관함으로 이동합니다.", action: "보관" },
};

const menu = computed(() => menus[scene]);
const dialog = computed(() => dialogs[scene]);
const date = { year: 2026, month: 8, day: 6 };
const dates = { start: { ...date, day: 3 }, end: date };
const dateTime = computed(() => scene.includes("date-time"));
const range = computed(() => scene.includes("range"));
const year = computed(() => scene.startsWith("year-"));
const periods = computed(() => year.value ? ["2024", "2025", "2026", "2027", "2028", "2029"] : ["7월", "8월", "9월", "10월", "11월", "12월"]);
const swatches = ["#245b73", "#86b7cf", "#8581b3", "#af6682", "#dba779", "#6a9b81"];
</script>

<template>
  <div v-if="menu" class="guide-overlay-preview guide-overlay-preview--menu">
    <UIButton v-if="menu.trigger" size="sm" variant="outline" :trailing-icon="ChevronDown">{{ menu.trigger }}</UIButton>
    <div class="guide-overlay-preview__popup" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <UIInput v-if="menu.search" :model-value="menu.search" label="검색" :icon="Search" size="sm" />
      <div v-for="(option, index) of menu.options" :key="option" class="guide-overlay-preview__option" :data-selected="index === 1 || undefined">
        {{ option }}
        <component v-if="index === 1" :is="scene === 'cascade-select' ? ChevronRight : Check" />
      </div>
    </div>
  </div>
  <div v-else-if="dialog" class="guide-overlay-preview guide-overlay-preview--modal">
    <div class="guide-overlay-preview__panel" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <strong>{{ dialog.title }}</strong>
      <p>{{ dialog.description }}</p>
      <div class="guide-overlay-preview__actions">
        <UIButton v-if="scene !== 'dialog'" size="sm" variant="outline">취소</UIButton>
        <UIButton size="sm">{{ dialog.action }}</UIButton>
      </div>
    </div>
  </div>
  <div v-else-if="scene === 'drawer' || scene === 'sheet'" class="guide-overlay-preview guide-overlay-preview--edge" :data-edge="scene">
    <div class="guide-overlay-preview__panel" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <strong>{{ scene === 'drawer' ? '배포 필터' : '문서 정렬' }}</strong>
      <template v-if="scene === 'drawer'">
        <UICheckbox :model-value="true" size="sm" label="진행 중" />
        <UICheckbox :model-value="false" size="sm" label="완료" />
      </template>
      <div v-else class="guide-overlay-preview__actions">
        <UIButton size="sm" variant="soft">최근 수정</UIButton>
        <UIButton size="sm" variant="ghost">이름순</UIButton>
      </div>
    </div>
  </div>
  <div v-else-if="scene === 'tooltip'" class="guide-overlay-preview guide-overlay-preview--small">
    <span class="guide-overlay-preview__tooltip">변경 사항은 자동 저장됩니다</span>
    <UIButton :icon="Info" size="sm" variant="outline" label="자동 저장 안내" />
  </div>
  <div v-else-if="scene === 'popover'" class="guide-overlay-preview guide-overlay-preview--small">
    <UIButton size="sm" variant="outline" :trailing-icon="ChevronDown">공유 설정</UIButton>
    <div class="guide-overlay-preview__panel" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <UISwitch :model-value="true" label="링크 공유" size="sm" />
    </div>
  </div>
  <div v-else-if="scene === 'toast'" class="guide-overlay-preview__toast" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
    <Check /> <div><strong>저장했습니다</strong><p>검토 메모를 업데이트했습니다.</p></div> <X />
  </div>
  <div v-else-if="scene === 'lightbox'" class="guide-overlay-preview guide-overlay-preview--media">
    <img :src="pinkFlower.src" alt="" decoding="async" />
    <div><img :src="pinkFlower.src" alt="" decoding="async" /><img :src="purpleFlowers.src" alt="" decoding="async" /></div>
  </div>
  <div v-else-if="scene.startsWith('date-')" class="guide-overlay-preview guide-overlay-preview--calendar">
    <UIButton size="sm" variant="outline" :trailing-icon="ChevronDown">
      {{ range ? '8월 3일 ~ 6일' : dateTime ? '8월 6일 오전 9:30' : '8월 6일' }}
    </UIButton>
    <UIRangeCalendar v-if="range" :model-value="dates" label="선택한 날짜 범위" />
    <UICalendar v-else :model-value="date" :default-highlighted-value="date" label="선택한 날짜" />
  </div>
  <div v-else-if="scene === 'color-picker'" class="guide-overlay-preview guide-overlay-preview--small">
    <UIColorPicker model-value="#245b73" label="강조 색상" />
    <div class="guide-overlay-preview__swatches" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <span v-for="color in swatches" :key="color" :style="{ backgroundColor: color }" />
    </div>
  </div>
  <div v-else class="guide-overlay-preview guide-overlay-preview--small">
    <UIButton size="sm" variant="outline" :trailing-icon="ChevronDown">{{ year ? '연도 선택' : '월 선택' }}</UIButton>
    <div class="guide-overlay-preview__periods" data-ui-style-role="overlay-surface" data-ui-style-slot="root">
      <UIButton v-for="(period, index) in periods" :key="period" :variant="index === 2 || (range && index === 1) ? 'soft' : 'ghost'" size="sm">{{ period }}</UIButton>
    </div>
  </div>
</template>

<style scoped>
.guide-overlay-preview {
  display: grid;
  box-sizing: border-box;
  justify-items: start;
  align-content: center;
  gap: var(--ui-space-xs);
  inline-size: min(100%, 20rem);
  min-inline-size: 0;
}

.guide-overlay-preview__popup,
.guide-overlay-preview__periods,
.guide-overlay-preview__swatches {
  display: grid;
  gap: var(--ui-space-2xs);
  inline-size: 100%;
  padding: var(--ui-space-xs);
  border-radius: var(--ui-radius-lg);
}

.guide-overlay-preview__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-2xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 550;
}

.guide-overlay-preview__option[data-selected] {
  background: var(--ui-color-selected);
  color: var(--ui-color-accent);
}

.guide-overlay-preview__option svg,
.guide-overlay-preview__toast svg { flex: none; inline-size: 1rem; block-size: 1rem; }

.guide-overlay-preview__panel {
  display: grid;
  gap: var(--ui-space-sm);
  max-inline-size: 100%;
  padding: var(--ui-space-md);
}

.guide-overlay-preview__panel p,
.guide-overlay-preview__toast p {
  margin: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  line-height: var(--ui-line-height-body);
  word-break: keep-all;
}

.guide-overlay-preview__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: end;
  gap: var(--ui-space-xs);
}

.guide-overlay-preview--modal,
.guide-overlay-preview--edge {
  inline-size: 100%;
  min-block-size: 10rem;
  padding: var(--ui-space-sm);
  border-radius: var(--ui-radius-md);
  background: color-mix(in srgb, var(--ui-color-text) 12%, var(--ui-color-surface-muted));
}

.guide-overlay-preview--modal { justify-items: center; }
.guide-overlay-preview--edge[data-edge="drawer"] { justify-items: end; align-content: stretch; }
.guide-overlay-preview--edge[data-edge="sheet"] { align-content: end; justify-items: stretch; }
.guide-overlay-preview--edge[data-edge="drawer"] .guide-overlay-preview__panel { inline-size: 64%; }
.guide-overlay-preview--small { inline-size: min(100%, 16rem); justify-items: center; }
.guide-overlay-preview--calendar { justify-items: center; justify-self: center; }

.guide-overlay-preview__tooltip {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-text);
  color: var(--ui-color-surface);
  font-size: var(--ui-font-size-body-sm);
}

.guide-overlay-preview__toast {
  display: flex;
  gap: var(--ui-space-sm);
  align-items: start;
  max-inline-size: 100%;
  padding: var(--ui-space-md);
}

.guide-overlay-preview__toast svg:first-child { color: var(--ui-color-success); }
.guide-overlay-preview__periods { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.guide-overlay-preview__swatches { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.guide-overlay-preview__swatches > span { aspect-ratio: 1; border-radius: var(--ui-radius-xs); }

.guide-overlay-preview--media {
  justify-items: center;
  padding: var(--ui-space-sm);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-text);
}

.guide-overlay-preview--media > img { inline-size: min(72%, 16rem); block-size: 7.5rem; object-fit: cover; }
.guide-overlay-preview--media > div { display: flex; gap: var(--ui-space-xs); }
.guide-overlay-preview--media > div img { inline-size: 2rem; block-size: 1.5rem; object-fit: cover; }
</style>
