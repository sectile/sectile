<script setup lang="ts">
import { ref } from "vue";
import Example from "./ButtonExampleDemo.vue";
import source from "./ButtonExampleDemo.vue?example-code&raw";

const guests = ref(1);
</script>

<template>
  <PlaygroundExample id="button-example" title="버튼으로 참석 인원 추가하기" description="참석자 추가를 누르면 클릭 이벤트에서 인원을 한 명씩 늘립니다." :source="source">
    <Example v-model:guests="guests" />
    <template #footer>
      <output>참석 {{ guests }}명</output>
    </template>
  </PlaygroundExample>
</template>
