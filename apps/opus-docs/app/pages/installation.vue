<script setup lang="ts">
import installCommand from "../../examples/installation/install.sh?example-source&raw";
import { integrationGuides } from "~/data/integration-guides";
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
  </div>
</template>
