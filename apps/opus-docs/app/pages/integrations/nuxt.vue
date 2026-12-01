<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import nuxtConfig from "../../../examples/installation/nuxt.config.ts?example-source&raw";
import nuxtAppConfig from "../../../examples/installation/custom/nuxt.config.ts?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-playground-heading tabindex="-1">모듈 등록</h2>
      <p>Nuxt 4.5 이상에서는 <code>nuxt.config.ts</code>의 <code>modules</code> 배열에 <code>@connextable/ui/nuxt</code>를 추가합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :code="nuxtConfig" language="typescript" />
      <p>모듈이 컴포넌트와 컴포저블, 스타일시트를 등록합니다. 템플릿에서 <code>UIButton</code>을 바로 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :code="autoImportExample" />
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>nuxt.config.ts</code>에서 <code>connextableUI.prefix</code>를 지정하면 Nuxt가 같은 이름으로 자동 임포트와 템플릿 타입을 연결합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :code="nuxtAppConfig" language="typescript" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :code="appButtonExample" />
    </section>
  </div>
</template>
