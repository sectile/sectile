<script setup lang="ts">
import type { ThemeColorChange, ThemeDefinition } from '@sectile/opus'
import { computed, ref } from 'vue'
import { changeReasons, type InternalPalette } from '~/data/internal-theme-criteria'

const props = defineProps<{
  theme: ThemeDefinition
  palette: InternalPalette
  changes: readonly ThemeColorChange[]
}>()

type Step = string | { readonly [step: string]: Step | undefined } | undefined
const step = (node: Step, name?: string): string | undefined =>
  typeof node === 'object' ? step(node[name ?? 'base'], undefined) : name ? undefined : node

const shown = computed<ThemeDefinition>(() => ({ ...props.theme, colorScheme: props.palette }))
const swatches = computed(() => {
  const { accent, surface, text } = ((props.palette === 'light' ? props.theme.tokens : props.theme.darkTokens)?.color ?? {}) as Record<string, Step>
  const fill = step(accent)
  const ink = step(accent, 'ink') ?? fill
  return [
    { label: '배경', use: '버튼, 선택', value: fill },
    { label: '배경 위 글자', use: '버튼 이름', value: step(accent, 'on') },
    { label: '글자', use: '링크, 탭', value: ink },
    { label: '선', use: '테두리, 표시', value: step(accent, 'line') ?? ink },
    { label: '화면', use: '바탕', value: step(surface) },
    { label: '본문', use: '제목, 설명', value: step(text) },
  ]
})

const days = [{ value: 'wed', label: '수요일' }, { value: 'thu', label: '목요일' }, { value: 'sat', label: '토요일' }]
const classes: Readonly<Record<string, string>> = { wed: '저녁 7시, 몸을 천천히 푸는 요가', thu: '아침 8시, 허리를 세우는 필라테스', sat: '오전 10시, 야외에서 하는 요가' }
const day = ref('wed')
const reminder = ref(true)
const waiting = ref(true)
</script>

<template>
  <UIThemeProvider :theme="shown" class="internal-theme-preview">
    <header>
      <h3>{{ palette === 'light' ? '밝은 화면' : '어두운 화면' }}</h3>
      <p>{{ changes.length ? changes.map(change => changeReasons[change][palette]).join(' ') : '고른 색을 그대로 씁니다.' }}</p>
    </header>

    <div class="internal-theme-preview__sample">
      <div class="internal-theme-preview__row internal-theme-preview__row--apart">
        <strong>이번 주 수업</strong>
        <UIBadge tone="accent">자리 3개</UIBadge>
      </div>
      <UITabs v-model="day" :items="days" label="요일">
        <template #panel="{ item }">
          <p>{{ classes[item.value] }} 수업입니다. <UIAnchor to="#theme-generator-criteria">색을 정한 기준 보기</UIAnchor></p>
        </template>
      </UITabs>
      <UIProgress label="이번 달 출석" :value="64" :max="100" />
      <div class="internal-theme-preview__row internal-theme-preview__row--apart">
        <UICheckbox v-model="reminder" label="수업 전에 알림 받기" />
        <UISwitch v-model="waiting" label="대기 신청" />
      </div>
      <div class="internal-theme-preview__row">
        <UIButton>예약하기</UIButton>
        <UIButton variant="soft">친구 초대</UIButton>
        <UIButton variant="outline" tone="neutral">취소</UIButton>
      </div>
    </div>

    <dl class="internal-theme-preview__colors">
      <div v-for="swatch in swatches" :key="swatch.label">
        <span class="internal-theme-preview__chip" :style="{ backgroundColor: swatch.value }" aria-hidden="true"></span>
        <dt>{{ swatch.label }} <span>{{ swatch.use }}</span></dt>
        <dd><code>{{ swatch.value }}</code></dd>
      </div>
    </dl>
  </UIThemeProvider>
</template>

<style scoped>
.internal-theme-preview {
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: var(--opus-space-xl);
  min-inline-size: 0;
  padding: var(--opus-space-2xl);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-panel-radius);
  background: var(--opus-color-surface);
  color: var(--opus-color-text);
}

.internal-theme-preview > header {
  display: grid;
  gap: var(--opus-space-2xs);
  margin-block-end: calc(var(--opus-space-sm) - var(--opus-space-xl));

  h3 { margin: 0; }
  /* Room for two lines, so that the sample below stays where it is while the color changes. Where one line is enough, the
     other one is the gap to the sample. */
  p { min-block-size: 2lh; margin: 0; color: var(--opus-color-text-muted); font-size: var(--opus-font-size-body); }
}

.internal-theme-preview__sample {
  display: grid;
  align-content: start;
  gap: var(--opus-space-lg);
  min-inline-size: 0;
}

.internal-theme-preview__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
}

.internal-theme-preview__row--apart { justify-content: space-between; }

.internal-theme-preview__colors {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr));
  gap: var(--opus-space-md);
  margin: 0;
  padding-block-start: var(--opus-space-lg);
  border-block-start: 1px solid var(--opus-color-divider);
  font-size: var(--opus-font-size-body);

  > div {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: var(--opus-space-sm);
    align-content: start;
    align-items: center;
  }

  dt { font-weight: var(--opus-font-weight-semibold); }
  dt span { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); font-weight: var(--opus-font-weight-regular); }
  dd { grid-column: 2; margin: 0; color: var(--opus-color-text-muted); }
  code { font-family: var(--opus-font-mono); font-size: var(--opus-font-size-caption); }
}

.internal-theme-preview__chip {
  grid-row: 1 / span 2;
  align-self: start;
  inline-size: 2.25rem;
  block-size: 2.25rem;
  border-radius: var(--opus-radius-sm);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--opus-color-text) 14%, transparent);
}
</style>
