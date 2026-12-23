<script setup lang="ts">
import installCommand from '../../examples/installation/install.sh?example-source&raw'
import { frameworkGuides } from '~/data/integration-guides'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="install">
      <h2 id="install" data-internal-heading tabindex="-1">패키지 설치하기</h2>
      <p>Vue 3.x 프로젝트에서 실행합니다. 최소 버전은 3.5.42입니다.</p>
      <InternalCodeBlock class="internal-guide__code" :prepared="installCommand" />
      <p id="typescript">
        타입 선언은 TypeScript 5.9.3, 6, 7을 지원합니다. <code>vue-tsc</code>로 Vue 템플릿을 검사할 때는 TypeScript 5.9.3 또는 6을 사용합니다.
      </p>
      <p id="browsers">
        스타일은 Chrome과 Edge 111, Firefox 114, Safari와 iOS 16.4 이상을 지원합니다.
      </p>
    </section>

    <section id="auto-imports" aria-labelledby="integration">
      <h2 id="integration" data-internal-heading tabindex="-1">프로젝트에 연결하기</h2>
      <InternalGuideLinks :items="frameworkGuides" />
    </section>
  </div>
</template>
