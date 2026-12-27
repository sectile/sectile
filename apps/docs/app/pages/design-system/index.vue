<script setup lang="ts">
import { Hourglass, Layers, Palette, PanelsTopLeft, PanelTop, Workflow } from '@lucide/vue'
import { nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef } from 'vue'
import { defineTheme } from '@sectile/opus'
import { docsTopics } from '~/data/docs-navigation'
import { derivation, tokenInfos } from '~/data/docs-tokens'
import { defaultTokenValues, readTokenValues } from '~/utils/token-values'

const systemGuides = [
  { ...docsTopics.theming, icon: Palette },
  { ...docsTopics.baseStyles, title: '브라우저 기본 스타일 확인하기', icon: PanelTop },
  { ...docsTopics.componentEvents, icon: Workflow },
  { ...docsTopics.overlays, icon: Layers },
  { ...docsTopics.sharedOverlay, icon: PanelsTopLeft },
  { ...docsTopics.overlayAsync, icon: Hourglass },
]

const typeScale = [
  { label: '큰 본문', token: '--opus-font-size-lg' },
  { label: '본문', token: '--opus-font-size-body' },
  { label: '작은 본문', token: '--opus-font-size-body-sm' },
  { label: '메타데이터', token: '--opus-font-size-metadata' },
  { label: '캡션', token: '--opus-font-size-caption' },
]
const typeWeights = [
  { label: '설명', token: '--opus-font-weight-regular' },
  { label: '값과 목록 항목', token: '--opus-font-weight-medium' },
  { label: '이름표와 버튼', token: '--opus-font-weight-semibold' },
  { label: '제목과 현재 위치', token: '--opus-font-weight-bold' },
]

const themable = tokenInfos.filter(({ theme }) => theme)
const derived = themable.filter(({ kind, defaultValue }) => kind === 'color' && derivation(defaultValue))
const summary = [
  { count: themable.length - derived.length, label: '기준 토큰', text: 'defineTheme으로 바꾸는 값입니다. 기준 색상, 글꼴, 간격, 모서리와 크기가 여기에 속합니다.' },
  { count: derived.length, label: '계산되는 색', text: 'hover, 눌림, 선택, 테두리처럼 기준색을 섞어 만듭니다. 기준색을 바꾸면 함께 따라 바뀌고, 직접 덮어쓸 수도 있습니다.' },
  { count: tokenInfos.length - themable.length, label: '고정 토큰', text: '포커스 링, 겹침 순서처럼 접근성과 일관성이 앞서는 값입니다. 테마로 바꾸지 않습니다.' },
]

const lightScheme = defineTheme({ colorScheme: 'light' })
const darkScheme = defineTheme({ colorScheme: 'dark' })
const lightProbe = useTemplateRef<{ $el: HTMLElement }>('lightProbe')
const darkProbe = useTemplateRef<{ $el: HTMLElement }>('darkProbe')
const lightValues = shallowRef(defaultTokenValues('light'))
const darkValues = shallowRef(defaultTokenValues('dark'))
const tokenValues = lightValues
const preview = useTemplateRef<HTMLElement>('preview')
let reducedMotion: MediaQueryList | undefined
let observer: MutationObserver | undefined

function readTokens() {
  if (!lightProbe.value || !darkProbe.value) return
  lightValues.value = readTokenValues(lightProbe.value.$el)
  darkValues.value = readTokenValues(darkProbe.value.$el)
}

onMounted(async () => {
  readTokens()
  // The color board and the table fill in after the tokens are read, so a link to a section waits for them.
  await nextTick()
  if (location.hash.startsWith('#design-')) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.addEventListener('change', readTokens)
  const scope = preview.value?.closest('[data-opus-theme]')
  if (scope) {
    observer = new MutationObserver(readTokens)
    observer.observe(scope, { attributes: true, attributeFilter: ['style'] })
  }
})

onUnmounted(() => {
  reducedMotion?.removeEventListener('change', readTokens)
  observer?.disconnect()
})
</script>

<template>
  <div ref="preview" class="design-overview">
    <UIThemeProvider ref="lightProbe" :theme="lightScheme" class="design-overview__probe" hidden aria-hidden="true" />
    <UIThemeProvider ref="darkProbe" :theme="darkScheme" class="design-overview__probe" hidden aria-hidden="true" />

    <section aria-labelledby="design-structure">
      <h2 id="design-structure" data-internal-heading tabindex="-1">토큰이 정해지는 방식</h2>
      <p class="design-overview__lead">
        모든 값은 <code>--opus-</code> CSS 변수입니다. 컴포넌트는 변수만 읽으므로, 값을 바꾸면 화면 전체가 함께 바뀝니다.
        <UIAnchor to="/design-system/theming">색상과 아이콘 바꾸기</UIAnchor>
      </p>
      <dl class="design-structure">
        <div v-for="item in summary" :key="item.label">
          <dt><span class="design-structure__count">{{ item.count }}</span> {{ item.label }}</dt>
          <dd>{{ item.text }}</dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="design-colors">
      <h2 id="design-colors" data-internal-heading tabindex="-1">색상</h2>
      <p class="design-overview__lead">밝게와 어둡게 값을 나란히 봅니다. 왼쪽이 밝게, 오른쪽이 어둡게입니다. 시스템 모드는 운영체제 설정에 따라 둘 중 하나를 씁니다.</p>
      <InternalTokenColors :light="lightValues" :dark="darkValues" />
    </section>

    <div class="design-overview__comparison">
      <section aria-labelledby="design-typography">
        <h2 id="design-typography" data-internal-heading tabindex="-1">타이포그래피</h2>
        <dl class="design-type-scale">
          <div v-for="type in typeScale" :key="type.token" class="design-type-scale__row">
            <dt :title="type.token">{{ type.label }} <code>{{ tokenValues[type.token] }}</code></dt>
            <dd :style="{ fontSize: `var(${type.token})` }">프로젝트 설정</dd>
          </div>
          <div v-for="type in typeWeights" :key="type.token" class="design-type-scale__row">
            <dt :title="type.token">{{ type.label }} <code>{{ tokenValues[type.token] }}</code></dt>
            <dd :style="{ fontWeight: `var(${type.token})` }">프로젝트 설정</dd>
          </div>
        </dl>
      </section>
      <InternalOverviewMotion :token-values="tokenValues" />
    </div>

    <InternalOverviewGeometry :token-values="tokenValues" />
    <section aria-labelledby="design-scrollbar">
      <h2 id="design-scrollbar" data-internal-heading tabindex="-1">스크롤바 스타일 적용하기</h2>
      <p><code>opus-scrollbar</code>를 붙이고, 양쪽 여백이 같아야 하면 <code>data-opus-scrollbar="centered"</code>를 추가합니다. <UIAnchor to="/components/scroll-area">ScrollArea 예제</UIAnchor></p>
      <div class="design-scrollbar-example opus-scrollbar" tabindex="0" role="region" aria-label="스크롤 예제">
        <ul role="list">
          <li v-for="name in ['정산 보고서', '월간 주문 현황', '배송 지연 내역', '상품별 재고', '반품 처리 기록', '결제 승인 내역']" :key="name">{{ name }}</li>
        </ul>
      </div>
    </section>
    <InternalOverviewControls />
    <InternalOverviewStates />
    <section aria-labelledby="design-tokens">
      <h2 id="design-tokens" data-internal-heading tabindex="-1">전체 토큰</h2>
      <p class="design-overview__lead">종류별로 거르거나 이름으로 찾습니다. 경로가 있는 토큰은 <code>defineTheme</code>의 <code>tokens</code>에 그대로 쓸 수 있습니다.</p>
      <InternalTokenReference :light="lightValues" :dark="darkValues" />
    </section>
    <section aria-labelledby="design-app-setup">
      <h2 id="design-app-setup" data-internal-heading tabindex="-1">앱에 기본 설정 적용하기</h2>
      <InternalGuideLinks :items="systemGuides" />
    </section>
  </div>
</template>

<style scoped>
.design-overview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(calc(var(--opus-space-md) * 6), 10vw, calc(var(--opus-space-md) * 8));
  padding-block-end: var(--opus-space-3xl);
}

.design-scrollbar-example {
  max-block-size: 9rem;
  max-inline-size: 22rem;
  overflow: auto;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface);

  > ul { list-style: none; padding: 0 var(--opus-space-md); margin: 0; }
  li { padding-block: var(--opus-space-sm); }
  li + li { border-block-start: 1px solid var(--opus-color-divider); }
}

.design-overview__comparison {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  row-gap: inherit;
  column-gap: var(--opus-space-3xl);
}

.design-overview :deep(h2[data-internal-heading]) {
  margin: 0 0 var(--opus-space-lg);
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.25;
}

.design-overview__lead {
  max-inline-size: 44rem;
  margin: 0 0 var(--opus-space-xl);
  color: var(--opus-color-text-muted);
}

.design-overview__probe {
  display: none;
}

.design-structure {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: var(--opus-space-xl) var(--opus-space-3xl);
  margin: 0;
}

.design-structure > div {
  padding-block-start: var(--opus-space-md);
  border-block-start: 2px solid var(--opus-color-accent-line);
}

.design-structure dt {
  font-size: var(--opus-font-size-lg);
  font-weight: 700;
}

.design-structure__count {
  color: var(--opus-color-accent-ink);
  font-variant-numeric: tabular-nums;
}

.design-structure dd {
  margin: var(--opus-space-xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.design-type-scale code {
  color: var(--opus-color-text-muted);
  font: var(--opus-font-size-metadata)/var(--opus-line-height-body) var(--opus-font-mono);
}

.design-type-scale {
  margin: 0;
}

.design-type-scale__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: var(--opus-space-md);
  min-block-size: var(--opus-control-height-md);
  border-block-start: 1px solid var(--opus-color-divider);
}

.design-type-scale__row:last-child {
  border-block-end: 1px solid var(--opus-color-divider);
}

.design-type-scale dt {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--opus-space-sm);
  font-size: var(--opus-font-size-metadata);
}

.design-type-scale dd {
  margin: 0;
  font-weight: 550;
  overflow-wrap: anywhere;
}
</style>
