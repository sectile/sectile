<script setup lang="ts">
import { createTheme, explainTheme, measureThemeContrast } from '@sectile/opus'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { contrastCriteria, mainColorPresets, statusNames, type InternalPalette } from '~/data/internal-theme-criteria'
import { internalThemeCall, internalThemeSource } from '~/utils/internal-theme-source'

const palettes: readonly InternalPalette[] = ['light', 'dark']
const main = ref<string>(mainColorPresets[0].value)
const theme = computed(() => createTheme(main.value))
const explained = computed(() => explainTheme(main.value))

const measured = computed(() => {
  const contrast = measureThemeContrast(theme.value)
  return contrastCriteria.map((criterion) => {
    const least = (palette: InternalPalette) => Math.min(...contrast[palette].filter(criterion.test).map(pair => pair.ratio ?? 0))
    const required = contrast.light.find(criterion.test)?.required ?? 4.5
    return { ...criterion, required, light: least('light'), dark: least('dark') }
  })
})
/** Rounded down, so a shown value never claims more than what was measured. */
const ratio = (value: number) => `${(Math.floor(value * 10) / 10).toFixed(1)}:1`

const similar = computed(() => explained.value.similar.map(role => statusNames[role]).join(', '))

// The preview follows the pointer. The code waits until the color rests, because its highlighting costs more.
const rested = ref(main.value)
let rest: ReturnType<typeof setTimeout> | undefined
watch(main, (color) => {
  clearTimeout(rest)
  rest = setTimeout(() => { rested.value = color }, 160)
})
onScopeDispose(() => clearTimeout(rest))
const call = computed(() => internalThemeCall(rested.value))
const source = computed(() => internalThemeSource(createTheme(rested.value), rested.value))

const joined = `import { createTheme } from '@sectile/opus'

export const brand = createTheme('#f5c518', {
  // 밝은 화면과 어두운 화면에 모두 쓰는 값입니다.
  tokens: {
    color: { surface: '#fdf8e7' },
    radius: { sm: '0.25rem' },
  },
  // 어두운 화면에서만 바꿀 값입니다.
  darkTokens: {
    color: { surface: '#1f1b12' },
  },
})`

const runtime = `<script setup lang="ts">
import { createTheme } from '@sectile/opus'
import { computed } from 'vue'

const props = defineProps<{ brandColor: string }>()
const brand = computed(() => createTheme(props.brandColor))
<\/script>

<template>
  <UIThemeProvider :theme="brand">
    <slot />
  </UIThemeProvider>
</template>`
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="theme-generator-make">
      <h2 id="theme-generator-make" data-internal-heading tabindex="-1">메인컬러 고르기</h2>
      <p>메인컬러를 하나 고르면 밝은 화면과 어두운 화면에 쓸 색을 함께 만듭니다. 색을 직접 고르거나 색상 코드를 입력하세요. 아래 미리보기와 코드가 바로 바뀝니다.</p>
      <div class="theme-generator">
        <div class="theme-generator__input">
          <UIColorPicker v-model="main" label="메인컬러" />
          <div class="theme-generator__choices">
            <div class="theme-generator__presets" role="group" aria-label="예시 색">
              <UIButton v-for="preset in mainColorPresets" :key="preset.value" size="sm" variant="outline" tone="neutral"
                :aria-pressed="main === preset.value" @click="main = preset.value">
                <span class="theme-generator__dot" :style="{ backgroundColor: preset.value }" aria-hidden="true"></span>
                {{ preset.label }}
              </UIButton>
            </div>
            <p role="status">{{ similar
              ? `이 색은 ${similar} 상태의 색과 비슷합니다. 메인 버튼과 상태 표시가 헷갈리지 않도록 상태에는 아이콘이나 문구를 함께 쓰세요.`
              : '성공, 주의, 오류의 색과 잘 구분됩니다.' }}</p>
          </div>
        </div>
        <InternalThemePreview v-for="palette in palettes" :key="palette" :palette
          :theme="theme" :changes="explained.changes[palette]" />
      </div>
    </section>

    <section aria-labelledby="theme-generator-criteria">
      <h2 id="theme-generator-criteria" data-internal-heading tabindex="-1">색을 정하는 기준</h2>
      <p>글자와 배경의 밝기 차이를 대비라고 합니다. 웹 접근성 지침(WCAG 2)은 글자에 4.5:1, 선과 표시에 3:1 이상을 요구합니다. 이 기준을 메인컬러가 실제로 쓰이는 조합마다 확인하고, 모자라면 같은 색조에서 밝기만 옮겨 가장 가까운 색을 고릅니다. 표의 값은 지금 고른 색으로 잰 결과이며, 한 줄에 여러 조합이 있으면 가장 낮은 값입니다.</p>
      <div class="theme-generator__table opus-scrollbar" tabindex="0" role="region" aria-label="고른 색의 대비">
        <table>
          <thead>
            <tr><th scope="col">보는 것</th><th scope="col">기준</th><th scope="col">밝은 화면</th><th scope="col">어두운 화면</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in measured" :key="row.id">
              <th scope="row">{{ row.title }} <span>{{ row.where }}</span></th>
              <td>{{ row.required }}:1</td>
              <td v-for="palette in palettes" :key="palette">{{ ratio(row[palette]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3>고른 색이 바뀌는 경우</h3>
      <p>버튼과 선택 표시의 배경에는 고른 색을 그대로 씁니다. 아래 경우에만 바꾸고, 무엇을 왜 바꿨는지 미리보기 위쪽에 적습니다.</p>
      <dl class="internal-guide-facts">
        <div><dt>버튼 글자</dt><dd>밝은 글자가 읽히는 색이면 밝은 글자를 씁니다. 조금만 어둡게 해도 읽히면 색을 어둡게 하고, 많이 바꿔야 하면 색은 두고 글자를 어둡게 합니다.</dd></div>
        <div><dt>배경과의 구분</dt><dd>어두운 화면에서 배경과 3:1보다 가까우면 색을 밝게 합니다. 밝은 화면에서 거의 흰색에 가까우면 어둡게 합니다.</dd></div>
        <div><dt>검정, 흰색, 회색</dt><dd>배경에 묻히면 밝은 화면에서는 어두운 색으로, 어두운 화면에서는 밝은 색으로 뒤집습니다.</dd></div>
      </dl>
      <h3>항상 지키는 것</h3>
      <dl class="internal-guide-facts">
        <div><dt>순수한 검정과 흰색</dt><dd><code>#000000</code>과 <code>#FFFFFF</code>는 쓰지 않습니다. 가장 어두운 색과 가장 밝은 색도 조금 부드럽게 둡니다.</dd></div>
        <div><dt>화면과 본문</dt><dd>바탕과 글자에 메인컬러를 아주 옅게 섞어 한 화면으로 어울리게 합니다.</dd></div>
        <div><dt>상태색과 차트</dt><dd>성공, 주의, 오류와 차트의 색은 뜻이 정해져 있어 바꾸지 않습니다. 메인컬러가 상태색과 비슷하면 알려 줍니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="theme-generator-code">
      <h2 id="theme-generator-code" data-internal-heading tabindex="-1">앱에서 쓰기</h2>
      <p>고른 색을 <code>createTheme</code>에 넘기면 위 미리보기와 같은 테마가 됩니다. 이 테마를 <code>UIAppProvider</code>의 <code>theme</code>에 넘기세요. 적용하는 방법은 <UIAnchor to="/design-system/theming#theming-accent">색상과 아이콘 바꾸기</UIAnchor>에서 설명합니다.</p>
      <InternalCodeBlock class="internal-guide__code theme-generator__call" filename="theme.ts" :code="call" />
      <h3>다른 값도 함께 정하기</h3>
      <p>화면 바탕, 상태색, 모서리처럼 직접 정하고 싶은 값은 두 번째 인자에 적습니다. 적은 값은 바꾸지 않고, 나머지 색을 그 값에 맞춰 정합니다. 예를 들어 바탕색을 적으면 그 바탕에서 읽히는 글자색과 링크색을 고릅니다. 적은 값끼리 서로 맞지 않으면 기준에 못 미칠 수 있으므로 <code>measureThemeContrast</code>로 확인하세요.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="joined" />
      <h3>사용자가 고른 색으로 만들기</h3>
      <p>고객사마다 브랜드색이 다르거나 사용자가 색을 고르는 서비스에서는 색이 바뀔 때마다 <code>createTheme</code>을 다시 부릅니다. 색을 고르는 화면에서 이 페이지처럼 색을 바꾼 이유나 비슷한 상태색을 알려 주려면 <code>explainTheme</code>을 함께 씁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="BrandScope.vue" :code="runtime" />
      <h3>계산된 값으로 쓰기</h3>
      <p><code>createTheme</code>을 쓰면 색을 계산하는 코드가 앱에 함께 담겨 압축한 크기로 약 6.5KB가 늘어납니다. 메인컬러가 정해져 있고 이 크기를 줄이고 싶다면 아래 값을 복사해 쓰세요. 결과는 같으며, 마음에 들지 않는 색은 값을 직접 고칠 수 있습니다.</p>
      <InternalCodeBlock class="internal-guide__code theme-generator__code" filename="theme.ts" :code="source" />
    </section>
  </div>
</template>

<style scoped>
.theme-generator {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: var(--opus-space-xl);
  margin-block-start: var(--opus-space-xl);
}

.theme-generator__input {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  align-items: start;
  gap: var(--opus-space-lg) var(--opus-space-2xl);
}

.theme-generator__presets {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}

.theme-generator__dot {
  inline-size: 0.875rem;
  block-size: 0.875rem;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--opus-color-text) 18%, transparent);
}

.theme-generator__choices {
  display: grid;
  flex: 1 1 16rem;
  align-content: start;
  gap: var(--opus-space-lg);

  /* Room for its longest text on a phone, so that the previews stay where they are while the color changes. */
  p { min-block-size: 3lh; max-inline-size: 30rem; margin: 0; }
}

/* The finished theme is what a reader came for, so all of it is seen. */
.theme-generator__code { --internal-code-max-block-size: none; }

.theme-generator__table {
  margin-block-start: var(--opus-space-lg);
  overflow-x: auto;

  table { inline-size: 100%; border-collapse: collapse; font-size: var(--opus-font-size-body-sm); }
  th, td { padding: var(--opus-space-sm) var(--opus-space-md) var(--opus-space-sm) 0; border-block-end: 1px solid var(--opus-color-divider); text-align: start; }
  thead th { color: var(--opus-color-text-muted); font-weight: var(--opus-font-weight-medium); white-space: nowrap; }
  tbody th { min-inline-size: 9rem; font-weight: var(--opus-font-weight-semibold); word-break: keep-all; }
  tbody th span { display: block; color: var(--opus-color-text-muted); font-weight: var(--opus-font-weight-regular); }
  td { font-variant-numeric: tabular-nums; white-space: nowrap; }
}
</style>
