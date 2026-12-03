<script setup lang="ts">
import { autoImportedUtilityNames } from "../../../../packages/ui/src/public-registry";
import autoImportExample from "../../examples/installation/auto-imports/App.vue?example-source&raw";
import installCommand from "../../examples/installation/install.sh?example-source&raw";
import { integrationGuides } from "~/data/integration-guides";
import { publicApiPath, publicApiSlug } from "~/data/public-api";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="install">
      <h2 id="install" data-playground-heading tabindex="-1">패키지 설치하기</h2>
      <p>Vue 3.5.42 이상인 프로젝트에서 실행합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" :prepared="installCommand" />
    </section>

    <section aria-labelledby="typescript">
      <h2 id="typescript" data-playground-heading tabindex="-1">TypeScript 호환성</h2>
      <dl class="docs-guide-facts">
        <div><dt>패키지의 공개 타입 선언</dt><dd>TypeScript 5.9.3, 6, 7을 지원합니다.</dd></div>
        <div><dt>Vue 템플릿 검사</dt><dd><code>vue-tsc</code>를 사용할 때는 TypeScript 5.9.3 또는 6을 선택합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="integration">
      <h2 id="integration" data-playground-heading tabindex="-1">프로젝트에 연결하기</h2>
      <DocsGuideLinks :items="integrationGuides" />
    </section>

    <section aria-labelledby="auto-imports">
      <h2 id="auto-imports" data-playground-heading tabindex="-1">자동 임포트로 함수 사용하기</h2>
      <p>Nuxt와 Vite에서는 유틸리티를 공개 이름으로 바로 호출합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="App.vue" :prepared="autoImportExample" />
      <h3>기본으로 등록되는 유틸리티</h3>
      <ul class="docs-auto-imports" role="list">
        <li v-for="name in autoImportedUtilityNames" :key="name">
          <UIAnchor :to="publicApiPath(publicApiSlug(name))"><code>{{ name }}</code></UIAnchor>
        </li>
      </ul>
      <dl class="docs-guide-facts">
        <div><dt>Nuxt / Vite</dt><dd><code>components</code>, <code>composables</code>, <code>utilities</code>는 기본값이 <code>true</code>입니다. 유틸리티 자동 등록은 <code>utilities: false</code>로 끕니다.</dd></div>
        <div><dt>Plain Vue</dt><dd>필요한 함수는 <code>@connextable/ui</code>에서 직접 가져옵니다.</dd></div>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.docs-auto-imports {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs) var(--ui-space-md);
  padding: 0;
  list-style: none;
}
</style>
