<script setup lang="ts">
import { useTemplateRef } from "vue";

defineProps<{ unmountOnExit?: boolean }>();
const body = useTemplateRef<HTMLElement>("body");
</script>

<template>
  <div class="ui-field">
    <UIDisclosure variant="outline" :unmount-on-exit="unmountOnExit">
      <UIDisclosureTrigger variant="ghost">본문 펼치기</UIDisclosureTrigger>
      <UIDisclosureContent lazy-mount>
        <div ref="body"><WireframePlaceholder block size="lg" /></div>
      </UIDisclosureContent>
    </UIDisclosure>
    <output>본문 {{ body ? "렌더링됨" : "렌더링되지 않음" }}</output>
  </div>
</template>
