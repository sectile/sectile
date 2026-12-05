<script setup lang="ts">
import { Info } from "@lucide/vue";
</script>

<template>
  <UIDialog trigger-label="대화상자 열기" :trigger-icon="Info" title="대화상자"
    description="대화상자가 열려 있는 동안 배경 화면은 조작할 수 없습니다.">
    <template #body><p>닫기 버튼을 누르면 열기 버튼으로 돌아옵니다.</p></template>
  </UIDialog>
</template>
