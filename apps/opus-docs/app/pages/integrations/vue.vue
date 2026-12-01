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
      <h2 id="vue" data-playground-heading tabindex="-1">Vue 플러그인 등록하기</h2>
      <p>앱 진입점에서 Vue 플러그인을 등록하고 <code>@connextable/ui/styles.css</code>를 가져옵니다. 템플릿에서 <code>UIButton</code>을 바로 사용할 수 있고 브라우저 기본 스타일도 함께 적용됩니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/main.ts" :prepared="vueSetup" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :prepared="autoImportExample" />
    </section>

    <section aria-labelledby="vue-prefix">
      <h2 id="vue-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>app.use()</code>에 <code>prefix</code>를 전달합니다. TypeScript에서는 같은 설정을 <code>VueComponentRegistration</code>에 연결해 템플릿 이름을 알립니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/main.ts" :prepared="vueAppSetup" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="vue-direct-import">
      <h2 id="vue-direct-import" data-playground-heading tabindex="-1">컴포넌트와 타입 직접 가져오기</h2>
      <p>앱 진입점에 <code>@connextable/ui/styles.css</code>를 연결합니다. 컴포넌트를 직접 임포트하면 템플릿에서도 임포트한 이름을 씁니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="src/App.vue" :prepared="directImportExample" />
    </section>
  </div>
</template>
