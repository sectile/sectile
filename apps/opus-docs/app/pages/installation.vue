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
      <p>Nuxt 모듈이나 Vite 플러그인을 연결하면 <code>defineComponentHandlers</code>를 임포트 문 없이 호출할 수 있습니다. 함수는 컴포넌트 접두사 설정에 관계없이 공개 이름 그대로 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="App.vue" :prepared="autoImportExample" />
      <h3>기본으로 등록되는 유틸리티</h3>
      <ul class="docs-auto-imports" role="list">
        <li v-for="name in autoImportedUtilityNames" :key="name">
          <UIAnchor :to="publicApiPath(publicApiSlug(name))"><code>{{ name }}</code></UIAnchor>
        </li>
      </ul>
      <p>Nuxt의 <code>connextableUI</code> 옵션과 Vite 플러그인 옵션에서 <code>components</code>, <code>composables</code>, <code>utilities</code>를 각각 설정합니다. 모두 기본값은 <code>true</code>이며, <code>utilities: false</code>로 유틸리티 등록만 끌 수 있습니다. Plain Vue에서는 함수가 필요한 파일에서 <code>@connextable/ui</code>로부터 가져옵니다.</p>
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
