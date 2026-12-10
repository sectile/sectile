<script setup lang="ts">

import ReportActions from "./ReportActions.vue";
</script>

<template>
  <UIAppProvider :confirm="{ acceptLabel: '승인', cancelLabel: '취소' }"
    :toast="{ label: '보고서 알림', provider: { hotkey: false, closeLabel: '알림 닫기' } }">
    <ReportActions />
  </UIAppProvider>
</template>
