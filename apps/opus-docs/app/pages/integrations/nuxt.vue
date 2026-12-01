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
      <p>Nuxt 4.5 이상에서는 <code>nuxt.config.ts</code>의 <code>modules</code> 배열에 <code>@connextable/ui/nuxt</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtConfig" />
      <p>모듈이 컴포넌트, 컴포저블, <UIAnchor to="/installation#auto-imports">자동 임포트 대상 유틸리티</UIAnchor>를 등록하고 브라우저 기본 스타일이 포함된 <code>@connextable/ui/styles.css</code>를 불러옵니다. 템플릿에서 <code>UIButton</code>을 바로 사용할 수 있습니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="autoImportExample" />
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>connextableUI.prefix</code>에 접두사를 지정합니다. 예를 들어 <code>App</code>을 지정하면 템플릿과 타입 선언에서 <code>AppButton</code>으로 접근합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtAppConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="nuxt-preferences">
      <h2 id="nuxt-preferences" data-playground-heading tabindex="-1">첫 화면부터 환경설정 적용하기</h2>
      <p>Nuxt의 <code>useCookie()</code>를 <UIAnchor to="/api/preference-storage"><code>PreferenceStorage</code></UIAnchor>에 연결하면 서버와 브라우저가 첫 렌더링에서 같은 저장값을 읽습니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="usePreferenceCookie.ts" :prepared="preferenceCookie" />
      <p>만든 저장소를 <UIAnchor to="/design-system/preferences#preferences">화면별 격자 설정 예제</UIAnchor>에 전달합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="NuxtPreferenceExample.vue" :prepared="nuxtPreferenceExample" />
    </section>
  </div>
</template>
