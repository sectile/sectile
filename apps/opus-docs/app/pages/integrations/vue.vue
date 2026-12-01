<script setup lang="ts">
import vueSetup from "../../../examples/installation/src/main.ts?example-source&raw";
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import vueAppSetup from "../../../examples/installation/custom/src/main.ts?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import directImportExample from "../../../examples/installation/direct/src/App.vue?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="vue">
      <h2 id="vue" data-playground-heading tabindex="-1">Vue 플러그인 등록</h2>
      <p>앱 진입점에서 Vue 플러그인과 스타일시트를 연결하면 <code>UIButton</code> 같은 이름으로 전역 등록됩니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/main.ts" :code="vueSetup" language="typescript" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :code="autoImportExample" />
    </section>

    <section aria-labelledby="vue-prefix">
      <h2 id="vue-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>app.use()</code>에 <code>prefix</code>를 전달합니다. TypeScript에서는 같은 설정을 <code>VueComponentRegistration</code>에 연결해 템플릿 이름을 알립니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/main.ts" :code="vueAppSetup" language="typescript" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :code="appButtonExample" />
    </section>

    <section aria-labelledby="vue-direct-import">
      <h2 id="vue-direct-import" data-playground-heading tabindex="-1">컴포넌트와 타입 직접 가져오기</h2>
      <p>필요한 컴포넌트와 타입은 <code>Button</code>, <code>CheckboxValue</code>처럼 공개 이름으로 가져옵니다. 앱 진입점에서 <code>@connextable/ui/styles.css</code>를 불러옵니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :code="directImportExample" />
    </section>
  </div>
</template>
