<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
const handlers = defineComponentHandlers("Button", {
  onClick() {
    count.value++
  },
})
</script>

<template>
  <UIButton v-bind="handlers">추가</UIButton>
  <output>{{ count }}개</output>
</template>
