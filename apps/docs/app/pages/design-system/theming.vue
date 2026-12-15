<script setup lang="ts">
const accent = `import { defineTheme } from '@sectile/opus'

// 기준색 하나만 바꿔도 hover, 눌림, 연한 배경, 선택 배경, 포커스 색이 따라옵니다.
export const brand = defineTheme({
  tokens: { color: { accent: '#6748a2' } },
})`

const steps = `defineTheme({
  tokens: {
    color: {
      // 역할을 객체로 쓰면 필요한 단계만 직접 지정합니다.
      accent: { base: '#f5c518', on: '#171a1c' },
      danger: { soft: 'var(--brand-danger-soft)' },
      surface: { base: '#ffffff', muted: '#f4f4f5' },
    },
    radius: { sm: '0.25rem', md: '0.5rem' },
    space: { md: '0.625rem' },
  },
})`

const appScheme = `export default defineNuxtConfig({
  // 앱 전체를 고정합니다. 지정하지 않으면 운영체제 설정을 따릅니다.
  app: { head: { htmlAttrs: { 'data-opus-color-scheme': 'dark' } } },
})`

const scheme = `<script setup lang="ts">
const light = defineTheme({ colorScheme: 'light' })
<\/script>

<template>
  <!-- 일부 영역만 고정합니다. -->
  <UIThemeProvider :theme="light">
    <Receipt />
  </UIThemeProvider>
</template>`

const toggle = `<script setup lang="ts">
const scheme = useColorScheme() // 'light' | 'dark' | 'system'
<\/script>

<template>
  <UIToggleGroup label="화면 모드" :model-value="[scheme]" :multiple="false" :deselectable="false"
    :options="[{ value: 'light', label: '밝게' }, { value: 'dark', label: '어둡게' }, { value: 'system', label: '시스템' }]"
    @update:model-value="scheme = $event[0]" />
</template>`

const restore = `export default defineNuxtConfig({
  modules: ['@sectile/opus/nuxt'],
  // 저장된 선택을 첫 화면이 그려지기 전에 복원하는 작은 스크립트를 넣습니다.
  // 인라인 스크립트를 막는 CSP에서는 끕니다.
  sectileOpus: { colorScheme: false },
})`

const tone = `<template>
  <UIButton>저장</UIButton>
  <UIButton tone="danger">삭제</UIButton>
  <UIButton tone="danger" variant="soft">삭제 요청</UIButton>
  <UIButton tone="neutral" variant="outline">취소</UIButton>
</template>`

const icons = `<script setup lang="ts">
import { MyChevronRight, MyClose, MySearch } from './icons'
<\/script>

<template>
  <UIAppProvider :icons="{ close: MyClose, next: MyChevronRight, search: MySearch }">
    <App />
  </UIAppProvider>
</template>`
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="theming-accent">
      <h2 id="theming-accent" data-internal-heading tabindex="-1">기준색 바꾸기</h2>
      <p>색은 의미로 정합니다. 강조색, 상태색(성공, 경고, 위험), 표면, 글자색이 기준이고, hover와 눌림, 연한 배경, 선택, 테두리 같은 나머지 색은 기준색에서 계산됩니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="accent" />
      <p>밝은 브랜드색은 그 위에 얹는 글자색(<code>on</code>)이 읽히는지 직접 확인하세요. <code>on</code> 색은 계산하지 않습니다.</p>
    </section>

    <section aria-labelledby="theming-steps">
      <h2 id="theming-steps" data-internal-heading tabindex="-1">단계를 직접 지정하기</h2>
      <p><code>tokens</code>는 <code>color</code>, <code>fontSize</code>, <code>radius</code>, <code>space</code>처럼 묶어서 씁니다. 색 역할은 문자열이면 기준색이고, 객체이면 <code>base</code>와 <code>hover</code>, <code>active</code>, <code>soft</code>, <code>on</code> 중 필요한 것만 지정합니다. 값에는 <code>var(--brand-500)</code> 같은 앱의 변수도 쓸 수 있습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="steps" />
      <p>중첩한 <code>ThemeProvider</code>는 바깥 테마를 이어받고, 안쪽이 지정한 값만 바꿉니다.</p>
    </section>

    <section aria-labelledby="theming-scheme">
      <h2 id="theming-scheme" data-internal-heading tabindex="-1">밝게, 어둡게, 시스템</h2>
      <p>다크 팔레트가 들어 있습니다. 아무것도 지정하지 않으면 운영체제 설정을 따르고, <code>light</code>나 <code>dark</code>로 고정할 수도 있습니다. 설정을 따르는 동작은 CSS로 처리되어 화면이 깜빡이지 않습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :code="appScheme" />
      <p>일부 영역만 고정하려면 <code>ThemeProvider</code>에 <code>colorScheme</code>을 지정한 테마를 넘깁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="Receipt.vue" :code="scheme" />
      <p>테마의 <code>tokens</code>는 라이트와 다크에 똑같이 적용됩니다. 모드별로 다른 값이 필요하면 모드를 고정한 테마를 따로 만듭니다.</p>
    </section>

    <section aria-labelledby="theming-toggle">
      <h2 id="theming-toggle" data-internal-heading tabindex="-1">사용자가 모드 고르기</h2>
      <p><code>useColorScheme</code>은 선택을 저장하고 문서에 적용합니다. 마운트되기 전에는 <code>system</code>이어서 서버와 브라우저의 첫 화면이 같습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="ColorSchemeToggle.vue" :code="toggle" />
      <p>Nuxt 모듈과 Vite 플러그인은 저장된 값을 첫 화면 전에 복원합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :code="restore" />
    </section>

    <section aria-labelledby="theming-tone">
      <h2 id="theming-tone" data-internal-heading tabindex="-1">버튼의 색 역할</h2>
      <p><code>tone</code>은 <code>variant</code>와 따로 고릅니다. 지정하지 않으면 채운 버튼과 연한 버튼은 강조색, 윤곽선과 고스트 버튼은 본문 글자색을 씁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="Actions.vue" :code="tone" />
    </section>

    <section aria-labelledby="theming-icons">
      <h2 id="theming-icons" data-internal-heading tabindex="-1">아이콘 바꾸기</h2>
      <p>Opus가 직접 그리는 아이콘은 모양이 아니라 용도로 이름이 붙어 있습니다. <code>UIAppProvider</code>의 <code>icons</code>에 바꿀 용도만 컴포넌트로 넘기면 모든 사용처가 바뀌고, 나머지는 기본 아이콘 그대로입니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="App.vue" :code="icons" />
      <p>용도 이름은 <code>IconPurpose</code> 타입에서 확인합니다. <code>previous</code>, <code>next</code>처럼 읽는 방향을 따르는 이름은 앱의 글쓰기 방향에 맞는 모양을 고르면 됩니다.</p>
    </section>
  </div>
</template>
