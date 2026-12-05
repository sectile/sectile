<script setup lang="ts">
import { docsHeaderButton } from "~/data/docs-appearance";
import { githubLogo, npmLogo } from "~/data/technology-logos";

const projectLinks = [
  { href: "https://github.com/connextable/ui", label: "GitHub 저장소", logo: githubLogo },
  { href: "https://www.npmjs.com/package/@connextable/ui", label: "npm 패키지", logo: npmLogo },
];
</script>

<template>
  <nav class="docs-project-links" aria-label="프로젝트 링크">
    <UIButton v-for="link in projectLinks" :key="link.href" v-bind="docsHeaderButton" layout="neutral-icon"
      :href="link.href" external target="_blank" rel="noopener noreferrer" :label="`${link.label} (새 탭)`" :title="link.label">
      <template #leading>
        <span class="docs-project-links__logo" :style="{ maskImage: `url('${link.logo}')` }" />
      </template>
    </UIButton>
  </nav>
</template>

<style scoped>
.docs-project-links {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-2xs);
}

.docs-project-links__logo {
  inline-size: 100%;
  block-size: 100%;
  background-color: currentColor;
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
}
</style>
