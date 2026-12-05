<script setup lang="ts">
import { ref } from "vue";

const { state } = useScrollArea(null);
const saves = ref(0);
const handlers = defineComponentHandlers("Button", {
  click() {
    saves.value++;
  },
});
</script>

<template>
  <AppButton variant="outline" v-bind="handlers">Save</AppButton>
  <output>{{ saves }}</output>
  <output>{{ state.atEdge.top }}</output>
  <!-- @vue-expect-error UIButton rejects variants outside its public API. -->
  <AppButton variant="unknown-variant">Save</AppButton>
</template>
