<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import nuxtConfig from "../../../examples/installation/nuxt.config.ts?example-source&raw";
import nuxtAppConfig from "../../../examples/installation/custom/nuxt.config.ts?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-playground-heading tabindex="-1">Nuxt 모듈 등록하기</h2>
      <p>Nuxt 4.5 이상에서는 <code>nuxt.config.ts</code>의 <code>modules</code> 배열에 <code>@connextable/ui/nuxt</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtConfig" />
      <p>모듈이 컴포넌트와 컴포저블을 등록하고 브라우저 기본 스타일이 포함된 <code>@connextable/ui/styles.css</code>를 자동으로 불러옵니다. 템플릿에서 <code>UIButton</code>을 바로 사용할 수 있습니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="autoImportExample" />
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>connextableUI.prefix</code>에 접두사를 지정합니다. 예를 들어 <code>App</code>을 지정하면 템플릿과 타입 선언에서 <code>AppButton</code>으로 접근합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtAppConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="appButtonExample" />
    </section>
  </div>
</template>
