<script setup lang="ts">
import { useTemplateRef } from "vue";

const body = useTemplateRef<HTMLElement>("body");
</script>

<template>
  <div class="ui-field">
    <UIDisclosure variant="outline">
      <UIDisclosureTrigger variant="ghost">본문 펼치기</UIDisclosureTrigger>
      <UIDisclosureContent lazy-mount>
        <div ref="body"><WireframePlaceholder block size="lg" /></div>
      </UIDisclosureContent>
    </UIDisclosure>
    <output>본문 {{ body ? "렌더링됨" : "렌더링 대기" }}</output>
  </div>
</template>
