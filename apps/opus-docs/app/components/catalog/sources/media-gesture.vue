<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { reactive, ref } from "vue";

const position = reactive({ x: 0, y: 0 });
const scale = ref(1);

const gestureHandlers = defineComponentHandlers("MediaGesture", {
  "onMove:gesture"({ value: input }) {
    if (input.kind === "drag") {
      position.x += input.after.x - input.before.x;
      position.y += input.after.y - input.before.y;
      return;
    }

    const [beforeA, beforeB] = input.before;
    const [afterA, afterB] = input.after;
    const before = Math.hypot(beforeA.x - beforeB.x, beforeA.y - beforeB.y);
    const after = Math.hypot(afterA.x - afterB.x, afterA.y - afterB.y);
    if (before > 0) scale.value = Math.min(3, Math.max(1, scale.value * after / before));
  },
});
</script>

<template>
  <UIMediaGesture class="gesture-surface" :start="() => true" v-bind="gestureHandlers">
    <img src="/lightbox/purple-flowers.jpg" alt="보랏빛 꽃 무리" draggable="false"
      :style="{ transform: `translate(${position.x}px, ${position.y}px) scale(${scale})` }" />
  </UIMediaGesture>
</template>

<style scoped>
.gesture-surface { max-inline-size: 32rem; overflow: clip; touch-action: none; }
.gesture-surface > img { display: block; inline-size: 100%; }
</style>
