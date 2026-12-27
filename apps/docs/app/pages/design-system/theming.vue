<script setup lang="ts">
const brand = `import { createTheme } from '@sectile/opus'

// 이 색 하나로 밝은 화면과 어두운 화면에 쓸 색을 모두 정합니다.
export const brand = createTheme('#f5c518')`

const accent = `import { defineTheme } from '@sectile/opus'

// 기준색 하나만 바꿔도 hover, 눌림, 연한 배경, 포커스 색이 따라옵니다.
export const brand = defineTheme({
  tokens: { color: { accent: '#6748a2' } },
  darkTokens: { color: { accent: '#c4aef0' } },
})`

const apply = `<script setup lang="ts">
import { brand } from './theme'
<\/script>

<template>
  <!-- 이 안의 모든 컴포넌트가 brand 테마를 씁니다. -->
  <UIAppProvider :theme="brand">
    <RouterView />
  </UIAppProvider>
</template>`

const steps = `defineTheme({
  tokens: {
    color: {
      // 역할을 객체로 쓰면 필요한 단계만 직접 지정합니다.
      accent: { base: '#f5c518', ink: '#7a5f00', on: '#171a1c' },
      danger: { soft: 'var(--brand-danger-soft)' },
      surface: { base: '#fbfbfc', muted: '#f1f1f3' },
    },
    radius: { sm: '0.25rem', md: '0.5rem' },
    space: { md: '0.625rem' },
  },
})`

const density = `<script setup lang="ts">
import { defineTheme } from '@sectile/opus'

const app = defineTheme({ density: 'comfortable' })
const tools = defineTheme({ density: 'compact' })
<\/script>

<template>
  <UIAppProvider :theme="app">
    <!-- 목록과 도구가 많은 영역만 촘촘하게 둡니다. -->
    <UIThemeProvider :theme="tools">
      <DocumentList />
    </UIThemeProvider>
    <RouterView />
  </UIAppProvider>
</template>`

const motion = `import { defineTheme } from '@sectile/opus'

// 두 시간을 0s로 두면 Opus의 모든 움직임이 멈춥니다.
export const calm = defineTheme({
  tokens: { motion: { fast: '0s', standard: '0s' } },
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

const palettes = `import { defineTheme } from '@sectile/opus'

export const brand = defineTheme({
  tokens: {
    color: { accent: '#6748a2', surface: '#fbfaff' },
    radius: { sm: '0.25rem' },
  },
  // 여기에 없는 radius는 어두운 화면에서도 tokens의 값을 씁니다.
  darkTokens: {
    color: { accent: '#c4aef0', surface: '#16131f' },
  },
})`

const toggle = `<script setup lang="ts">
import { useColorScheme } from '@sectile/opus'

// scheme은 'light' | 'dark' | 'system' 중 하나이며, 값을 바꾸면 곧바로 화면이 바뀝니다.
const scheme = useColorScheme()

const options = [
  { value: 'light', label: '밝게' },
  { value: 'dark', label: '어둡게' },
  { value: 'system', label: '시스템' },
]

function select(value: string | null) {
  if (value === 'light' || value === 'dark' || value === 'system') scheme.value = value
}
<\/script>

<template>
  <!-- 설정 화면에 두는 "밝게 / 어둡게 / 시스템" 선택 -->
  <UIRadioGroup variant="segmented" label="화면 모드" :options="options"
    :model-value="scheme" @update:model-value="select" />
</template>`

const restore = `export default defineNuxtConfig({
  modules: ['@sectile/opus/nuxt'],
  // 저장된 선택을 첫 화면이 그려지기 전에 복원하는 작은 스크립트를 넣습니다.
  // 인라인 스크립트를 막는 CSP에서는 끕니다.
  sectile: { colorScheme: false },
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
      <h2 id="theming-accent" data-internal-heading tabindex="-1">브랜드색 입히기</h2>
      <p>브랜드색 하나만 있으면 앱 전체의 색을 맞출 수 있습니다. <code>createTheme</code>으로 테마를 만들고, 그 테마를 앱의 <code>UIAppProvider</code>에 넘깁니다. 두 단계면 끝납니다.</p>
      <h3>1. 테마 만들기</h3>
      <p>브랜드색을 넘기면 버튼, 링크, 테두리, 화면 바탕과 글자에 쓸 색이 모두 정해집니다. 밝은 노란색처럼 글자로는 읽히지 않는 색도 그대로 버튼에 쓰고, 링크에는 읽히는 색을 따로 고릅니다. 고른 색이 어떻게 보이는지는 <UIAnchor to="/design-system/theme-generator">테마 만들기</UIAnchor>에서 미리 확인하고, 모서리나 바탕색을 함께 정하는 방법도 거기에서 볼 수 있습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="brand" />
      <h3>2. 앱에 적용하기</h3>
      <p>앱의 가장 바깥에 있는 <code>UIAppProvider</code>에 <code>theme</code>으로 넘기면 그 안의 모든 컴포넌트에 적용됩니다. 한 번 감싸면 컴포넌트마다 따로 지정할 필요가 없습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="App.vue" :code="apply" />
    </section>

    <section aria-labelledby="theming-base">
      <h2 id="theming-base" data-internal-heading tabindex="-1">기준색을 직접 정하기</h2>
      <p>Opus의 색은 모양이 아니라 의미로 정해져 있습니다. 앱의 성격을 정하는 강조색, 성공, 경고, 오류를 알리는 상태색, 화면 바탕과 글자색이 그 기준입니다. 디자인 시안처럼 쓸 색이 이미 정해져 있다면 <code>defineTheme</code>에 바꿀 기준색만 적습니다. <code>createTheme</code>과 달리 읽히는지 확인하거나 색을 고치지 않고, 적은 값을 그대로 씁니다.</p>
      <p>아래는 강조색만 바꾼 테마입니다. <code>tokens</code>는 기본값이고 <code>darkTokens</code>는 어두운 화면에서 바꿀 값입니다. 적지 않은 색은 기본값 그대로입니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="accent" />
      <h3>기준색에서 따라오는 색</h3>
      <p>강조색 하나를 바꾸면 그 색에서 아래 색이 계산됩니다. 상태색(성공, 경고, 오류)도 같은 방식입니다. 계산된 값은 <UIAnchor to="/design-system#design-colors">디자인 토큰의 색상</UIAnchor>에서 밝게와 어둡게로 나란히 볼 수 있습니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>hover</code>, <code>active</code></dt><dd>포인터를 올렸을 때와 누르고 있을 때의 색입니다.</dd></div>
        <div><dt><code>soft</code></dt><dd>연한 버튼이나 안내 영역처럼 기준색을 옅게 깐 배경입니다. 이 배경에도 <code>hover</code>와 <code>active</code>가 있습니다.</dd></div>
        <div><dt><code>ink</code></dt><dd>링크나 오류 문구처럼 기준색으로 쓰는 글자입니다. 지정하지 않으면 기준색과 같습니다.</dd></div>
        <div><dt><code>line</code></dt><dd>테두리, 밑줄, 슬라이더처럼 선이나 표시에 쓰는 색입니다. 지정하지 않으면 <code>ink</code>와 같습니다.</dd></div>
        <div><dt><code>on</code></dt><dd>기준색 배경 위에 올리는 글자색입니다. 계산하지 않고 기본값을 씁니다.</dd></div>
      </dl>
      <p>밝은 노란색은 버튼 배경으로는 좋지만 흰 바탕의 글자로는 읽히지 않고, 그 위의 밝은 글자도 읽히지 않습니다. 이런 색을 <code>defineTheme</code>으로 쓰려면 <code>ink</code>, <code>line</code>, <code>on</code>을 어두운 색으로 지정해야 합니다. 직접 정한 테마가 읽히는지는 <code>measureThemeContrast</code>로 잴 수 있습니다.</p>
    </section>

    <section aria-labelledby="theming-steps">
      <h2 id="theming-steps" data-internal-heading tabindex="-1">단계를 직접 지정하기</h2>
      <p>계산된 색이 마음에 들지 않으면 그 단계만 직접 정합니다. 색 역할을 문자열로 쓰면 기준색이고, 객체로 쓰면 <code>base</code>, <code>hover</code>, <code>active</code>, <code>soft</code>, <code>ink</code>, <code>line</code>, <code>on</code> 중 필요한 것만 지정합니다. 지정하지 않은 단계는 기준색에서 계산됩니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="steps" />
      <p>색 말고도 <code>radius</code>(모서리), <code>space</code>(간격), <code>fontSize</code>(글자 크기), <code>fontWeight</code>(글자 굵기), <code>control.height</code>(컨트롤 높이)처럼 같은 방식으로 묶어서 바꿀 수 있는 값이 있습니다. 바꿀 수 있는 이름과 기본값은 <UIAnchor to="/design-system#design-tokens">전체 토큰</UIAnchor>의 <code>defineTheme</code> 경로 열에서 찾습니다. 값에는 <code>var(--brand-500)</code> 같은 앱의 CSS 변수도 쓸 수 있습니다.</p>
      <p>일부 영역에만 다른 테마를 쓰고 싶으면 그 영역을 <code>UIThemeProvider</code>로 감쌉니다. 안쪽은 바깥 테마를 이어받고, 안쪽에서 지정한 값만 바뀝니다. 안쪽에서 기준색을 바꾸면 바깥에서 지정한 그 색의 단계는 이어받지 않고 새 기준색에서 다시 계산합니다.</p>
    </section>

    <section aria-labelledby="theming-surface">
      <h2 id="theming-surface" data-internal-heading tabindex="-1">화면의 층</h2>
      <p>바탕은 세 층으로 나뉘고, 밝은 화면과 어두운 화면 모두 위에 있는 층일수록 밝습니다. 세 층은 기준 바탕색인 <code>surface</code> 하나에서 계산되므로 보통은 그 값만 바꿉니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>surface.canvas</code></dt><dd>페이지의 바탕입니다. <code>UIAppProvider</code>가 그립니다.</dd></div>
        <div><dt><code>surface</code></dt><dd>페이지 위에 놓인 구역입니다. 사이드바나 대시보드의 패널이 이 색입니다.</dd></div>
        <div><dt><code>surface.raised</code></dt><dd>구역 위에 놓이거나 떠 있는 것입니다. 카드, 입력란, 윤곽선 버튼, 메뉴, 대화상자가 이 색입니다.</dd></div>
        <div><dt><code>surface.muted</code></dt><dd>놓인 곳보다 어둡게 파인 자리입니다. 이어 붙은 버튼의 바탕이 이 색입니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="theming-density">
      <h2 id="theming-density" data-internal-heading tabindex="-1">밀도 고르기</h2>
      <p>컨트롤의 높이와 간격, 모서리, 글자 크기는 <code>density</code> 하나로 함께 정합니다. 컴포넌트의 <code>size</code>는 그 밀도 안에서 다섯 단계 중 하나를 고릅니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>compact</code></dt><dd>기본 컨트롤의 높이가 28px입니다. 편집기나 관리 도구처럼 한 화면에 많은 것을 두고 오래 쓰는 앱에 맞습니다. 글자 크기는 <code>comfortable</code>과 같습니다.</dd></div>
        <div><dt><code>comfortable</code></dt><dd>기본값이며 컨트롤의 높이는 36px, 본문은 14px입니다.</dd></div>
        <div><dt><code>spacious</code></dt><dd>컨트롤의 높이는 44px, 본문은 16px입니다. 상품이나 글처럼 읽고 고르는 화면에 맞습니다.</dd></div>
      </dl>
      <p>한 화면에서 영역마다 밀도가 달라도 됩니다. 그 영역을 <code>UIThemeProvider</code>로 감싸면 안쪽의 컨트롤, 간격, 글자가 모두 그 밀도를 따릅니다. 손가락으로 쓰는 기기에서는 어느 밀도에서도 누르기 쉽도록 컨트롤의 높이만 <code>spacious</code>와 같아집니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="App.vue" :code="density" />
      <p><code>tokens</code>에 직접 적은 값은 밀도보다 우선합니다. 모서리만 각지게 하고 나머지는 밀도를 따르게 하려면 <code>radius</code>만 적습니다. 세 밀도로 만든 앱은 <UIAnchor to="/showcase">쇼케이스</UIAnchor>에서 볼 수 있습니다.</p>
    </section>

    <section aria-labelledby="theming-motion">
      <h2 id="theming-motion" data-internal-heading tabindex="-1">움직임 줄이기</h2>
      <p>모든 움직임의 시간은 <code>motion.fast</code>와 <code>motion.standard</code> 둘에서 나옵니다. 운영체제에서 동작 줄이기를 켜면 두 값이 저절로 <code>0</code>이 됩니다. 앱의 설정으로도 끌 수 있게 하려면 두 값을 <code>0s</code>로 적은 테마를 넘깁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="motion" />
    </section>

    <section aria-labelledby="theming-scheme">
      <h2 id="theming-scheme" data-internal-heading tabindex="-1">밝게, 어둡게, 시스템</h2>
      <p>Opus에는 밝은 팔레트와 어두운 팔레트가 모두 들어 있어서, 따로 만들지 않아도 다크 모드가 동작합니다. 모드는 세 가지입니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>system</code></dt><dd>기본값입니다. 운영체제의 밝게 또는 어둡게 설정을 따라갑니다. CSS로 처리되므로 화면이 깜빡이지 않습니다.</dd></div>
        <div><dt><code>light</code></dt><dd>항상 밝게 보입니다.</dd></div>
        <div><dt><code>dark</code></dt><dd>항상 어둡게 보입니다.</dd></div>
      </dl>
      <p>앱 전체를 한 모드로 고정하려면 <code>html</code> 요소에 속성을 붙입니다. Nuxt에서는 설정 파일에서 지정합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :code="appScheme" />
      <p>영수증처럼 일부 영역만 항상 밝게 두고 싶다면 <code>colorScheme</code>을 지정한 테마를 만들어 <code>UIThemeProvider</code>에 넘깁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="Receipt.vue" :code="scheme" />
      <h3>모드마다 다른 색 쓰기</h3>
      <p>테마의 <code>tokens</code>에 적은 값은 밝게와 어둡게에 똑같이 적용됩니다. 어두운 화면에서 다른 값이 필요하면 그 값만 <code>darkTokens</code>에 적습니다. 테마 하나가 두 화면을 모두 담으므로, 모드가 바뀌면 색도 함께 바뀝니다. 사용자가 고른 모드, 운영체제 설정, 일부 영역에 고정한 모드에서 모두 똑같이 동작합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="theme.ts" :code="palettes" />
    </section>

    <section aria-labelledby="theming-toggle">
      <h2 id="theming-toggle" data-internal-heading tabindex="-1">사용자가 모드 고르기</h2>
      <p>사용자가 밝게, 어둡게, 시스템 중에서 직접 고르게 하려면 <code>useColorScheme</code>을 씁니다. 값을 바꾸면 선택이 브라우저에 저장되고 문서에 바로 적용됩니다. 아래는 이 값을 설정 화면의 선택 버튼 묶음에 연결한 예입니다. 페이지가 마운트되기 전에는 항상 <code>system</code>이라서 서버가 그린 화면과 브라우저의 첫 화면이 같습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="ColorSchemeToggle.vue" :code="toggle" />
      <p>저장된 선택은 새로고침 뒤에도 남아야 하므로, 화면이 그려지기 전에 복원해야 깜빡임이 없습니다. Nuxt 모듈과 Vite 플러그인이 이 복원을 자동으로 넣어 줍니다. 아래 설정은 복원을 끄는 방법이며, 인라인 스크립트를 막는 CSP를 쓸 때만 필요합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :code="restore" />
    </section>

    <section aria-labelledby="theming-tone">
      <h2 id="theming-tone" data-internal-heading tabindex="-1">버튼의 색 역할</h2>
      <p>버튼은 모양(<code>variant</code>)과 색 역할(<code>tone</code>)을 따로 고릅니다. 삭제처럼 위험한 동작은 <code>tone="danger"</code>로, 눈에 덜 띄어야 하는 취소는 <code>tone="neutral"</code>로 표시합니다. <code>tone</code>을 지정하지 않으면 채운 버튼과 연한 버튼은 강조색, 윤곽선과 고스트 버튼은 본문 글자색을 씁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="Actions.vue" :code="tone" />
    </section>

    <section aria-labelledby="theming-icons">
      <h2 id="theming-icons" data-internal-heading tabindex="-1">아이콘 바꾸기</h2>
      <p>Opus가 컴포넌트 안에서 직접 그리는 아이콘(닫기 버튼의 ×, 페이지 이동 화살표, 검색 돋보기 등)은 모양이 아니라 용도로 이름이 붙어 있습니다. 어떤 아이콘 라이브러리든 상관없이, 아이콘을 그리는 Vue 컴포넌트를 <code>UIAppProvider</code>의 <code>icons</code>에 용도별로 넘기면 됩니다. 한 번 지정하면 그 용도를 쓰는 모든 컴포넌트가 바뀌고, 넘기지 않은 용도는 기본 아이콘 그대로입니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="App.vue" :code="icons" />
      <p>용도 이름은 <code>IconPurpose</code> 타입에서 확인합니다. <code>previous</code>, <code>next</code>처럼 읽는 방향을 따르는 이름은 앱의 글쓰기 방향에 맞는 모양을 고르면 됩니다.</p>
    </section>
  </div>
</template>
