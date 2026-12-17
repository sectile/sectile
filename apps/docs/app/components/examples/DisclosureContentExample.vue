<script setup lang="ts">
defineProps<{ unmountOnExit?: boolean }>()
const rendered = defineModel<boolean>('rendered', { default: false })
</script>

<template>
  <UIDisclosure variant="outline" :unmount-on-exit="unmountOnExit">
    <UIDisclosureTrigger variant="ghost">본문 펼치기</UIDisclosureTrigger>
    <UIDisclosureContent lazy-mount>
      <div :ref="element => rendered = element !== null"><WireframePlaceholder block size="lg" /></div>
    </UIDisclosureContent>
  </UIDisclosure>
</template>
