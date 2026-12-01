<script setup lang="ts">
import ButtonAsyncExample from "~/components/examples/ButtonAsyncExample.vue";
import ButtonExample from "~/components/examples/ButtonExample.vue";
import ButtonFormExample from "~/components/examples/ButtonFormExample.vue";
import ButtonFullWidthExample from "~/components/examples/ButtonFullWidthExample.vue";
import ButtonLinkExample from "~/components/examples/ButtonLinkExample.vue";
import ButtonPendingExample from "~/components/examples/ButtonPendingExample.vue";
import ButtonUsageExample from "~/components/examples/ButtonUsageExample.vue";
import IconButtonExample from "~/components/examples/IconButtonExample.vue";

const prefetchCode = `<template>
  <UIButton to="/components/dialog" prefetch-on="interaction">Dialog 문서 열기</UIButton>
  <UIButton to="/components/data-table" no-prefetch>DataTable 문서 열기</UIButton>
</template>`;

definePageMeta({
  title: "Button",
  description: "화면 동작을 실행하거나 다른 페이지로 이동합니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <ButtonExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <ButtonUsageExample topic="label" />
      <ButtonUsageExample topic="icons" />
      <IconButtonExample />
      <ButtonUsageExample topic="appearance" />
      <ButtonUsageExample topic="size" />
      <ButtonFullWidthExample />
      <ButtonUsageExample topic="disabled" />
      <ButtonUsageExample topic="loading" />
      <p class="button-page__intro">
        이동에 버튼 스타일이 필요하면 Button에 주소를 전달합니다.
        본문에 넣는 텍스트 링크는 <UIAnchor to="/components/anchor">Anchor</UIAnchor>로 표시합니다.
      </p>
      <ButtonLinkExample />
      <section class="button-page__prefetch" aria-labelledby="button-prefetch">
        <h3 id="button-prefetch" data-playground-heading tabindex="-1">내부 링크 프리패치 제어하기</h3>
        <ul class="docs-guide-list">
          <li><code>prefetch-on</code>으로 화면에 들어올 때나 상호작용할 때 중 미리 가져올 시점을 정합니다.</li>
          <li><code>no-prefetch</code>로 해당 링크의 프리패치를 끕니다.</li>
        </ul>
        <p>옵션을 생략하면 앱의 Nuxt 설정을 따릅니다.</p>
        <PlaygroundCodeBlock :code="prefetchCode" label="Button의 내부 링크 프리패치" />
      </section>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <ButtonPendingExample />
      <ButtonAsyncExample />
      <div id="form"><ButtonFormExample /></div>
    </PlaygroundExampleSection>
  </div>
</template>

<style scoped>
.button-page__intro {
  margin: 0 0 calc(var(--ui-space-md) * 2);
  color: var(--ui-color-text-muted);
  word-break: keep-all;
}

.button-page__prefetch { margin-block-end: 3rem; }
.button-page__prefetch h3 { margin-block: 0 var(--ui-space-sm); }
.button-page__prefetch p { margin-block: 0 var(--ui-space-md); color: var(--ui-color-text-muted); }
</style>
