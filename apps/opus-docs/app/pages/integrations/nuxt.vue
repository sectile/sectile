<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import nuxtConfig from "../../../examples/installation/nuxt.config.ts?example-source&raw";
import nuxtAppConfig from "../../../examples/installation/custom/nuxt.config.ts?example-source&raw";
import preferenceCookie from "../../../examples/preferences/usePreferenceCookie.ts?example-source&raw";
import nuxtPreferenceExample from "../../../examples/preferences/NuxtPreferenceExample.vue?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-playground-heading tabindex="-1">Nuxt 모듈 등록하기</h2>
      <p>Nuxt 4.5 이상에서 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="autoImportExample" />
      <p>모듈이 자동 임포트와 기본 스타일을 적용합니다. <UIAnchor to="/installation#auto-imports">자동 등록 범위</UIAnchor></p>
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>connextableUI.prefix</code>를 지정하면 템플릿 이름과 타입 선언이 함께 바뀝니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtAppConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="nuxt-preferences">
      <h2 id="nuxt-preferences" data-playground-heading tabindex="-1">첫 화면부터 환경설정 적용하기</h2>
      <p><code>useCookie()</code>로 서버와 브라우저의 첫 렌더링에 같은 저장값을 적용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="usePreferenceCookie.ts" :prepared="preferenceCookie" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="NuxtPreferenceExample.vue" :prepared="nuxtPreferenceExample" />
      <p><UIAnchor to="/design-system/preferences#preferences">화면별 환경설정 예제</UIAnchor></p>
    </section>
  </div>
</template>
