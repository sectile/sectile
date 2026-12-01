<script setup lang="ts">
import installCommand from "../../examples/installation/install.sh?raw";
import { docsTopics } from "~/data/docs-navigation";
import { nuxtLogo, viteLogo, vueLogo } from "~/data/technology-logos";

const integrations = [
  { ...docsTopics.nuxt, logo: nuxtLogo },
  { ...docsTopics.vite, logo: viteLogo },
  { ...docsTopics.vue, logo: vueLogo },
];
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="install">
      <h2 id="install" data-playground-heading tabindex="-1">패키지 설치</h2>
      <p>Vue 3.5.42 이상에서 사용할 수 있습니다. 프로젝트에서 패키지를 설치합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" :code="installCommand" language="shellscript" />
    </section>

    <section aria-labelledby="typescript">
      <h2 id="typescript" data-playground-heading tabindex="-1">TypeScript 호환성</h2>
      <p>공개 타입 선언은 TypeScript 5.9.3, 6, 7을 지원합니다. <code>vue-tsc</code>로 Vue 템플릿을 검사할 때는 TypeScript 5.9 또는 6을 사용합니다.</p>
    </section>

    <section aria-labelledby="integration">
      <h2 id="integration" data-playground-heading tabindex="-1">프로젝트에 연결</h2>
      <ul class="docs-guide-links" role="list">
        <li v-for="topic in integrations" :key="topic.path">
          <UIAnchor :to="topic.path" class="docs-guide-links__link">
            <img :src="topic.logo" alt="" width="16" height="16" />
            {{ topic.title }}
          </UIAnchor>
          <p>{{ topic.description }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>
