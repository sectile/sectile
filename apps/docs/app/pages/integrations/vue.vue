<script setup lang="ts">
import vueSetup from '../../../examples/installation/src/main.ts?example-source&raw'
import autoImportExample from '../../../examples/installation/src/App.vue?example-source&raw'
import vueAppSetup from '../../../examples/installation/custom/src/main.ts?example-source&raw'
import appButtonExample from '../../../examples/installation/custom/src/App.vue?example-source&raw'
import directImportExample from '../../../examples/installation/direct/src/App.vue?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="vue">
      <h2 id="vue" data-internal-heading tabindex="-1">Vue 플러그인 등록하기</h2>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="vueSetup" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="autoImportExample" />
    </section>

    <section aria-labelledby="vue-prefix">
      <h2 id="vue-prefix" data-internal-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p>같은 접두사를 플러그인과 <code>VueComponentRegistration</code>에 전달합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="vueAppSetup" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="vue-direct-import">
      <h2 id="vue-direct-import" data-internal-heading tabindex="-1">컴포넌트와 타입 직접 가져오기</h2>
      <p>앱 진입점에 <code>@sectile/opus/styles.css</code>를 연결합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="directImportExample" />
    </section>
  </div>
</template>
