<script setup lang="ts">
import ButtonAsyncExample from "~/components/examples/ButtonAsyncExample.vue";
import ButtonExample from "~/components/examples/ButtonExample.vue";
import ButtonFormExample from "~/components/examples/ButtonFormExample.vue";
import ButtonFullWidthExample from "~/components/examples/ButtonFullWidthExample.vue";
import ButtonLinkExample from "~/components/examples/ButtonLinkExample.vue";
import ButtonPendingExample from "~/components/examples/ButtonPendingExample.vue";
import ButtonPrefetchExample from "~/components/examples/ButtonPrefetchExample.vue";
import ButtonUsageExample from "~/components/examples/ButtonUsageExample.vue";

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
      <p id="button-icon-only" class="button-page__intro">
        아이콘만 표시하는 버튼에는 <UIAnchor to="/components/icon-button">IconButton</UIAnchor>을 사용합니다.
      </p>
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
      <ButtonPrefetchExample />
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

</style>
