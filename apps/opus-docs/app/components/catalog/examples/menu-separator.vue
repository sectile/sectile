<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { Bold, Italic, RotateCcw } from "@lucide/vue";
import { ref } from "vue";

const commands = [
  { id: "bold", parentID: null },
  { id: "italic", parentID: null },
  { id: "reset", parentID: null },
];
const bold = ref(false);
const italic = ref(false);
const handlers = defineComponentHandlers("Menu", {
  "invoke"({ value: id }) {
    if (id === "bold") bold.value = !bold.value;
    if (id === "italic") italic.value = !italic.value;
    if (id === "reset") {
      bold.value = false;
      italic.value = false;
    }
  },
});
</script>

<template>
  <div class="document-format">
    <UIMenu :items="commands" label="문장 서식" v-bind="handlers">
      <UIMenuItem value="bold" :icon="Bold">{{ bold ? "굵게 해제" : "굵게" }}</UIMenuItem>
      <UIMenuItem value="italic" :icon="Italic">{{ italic ? "기울임 해제" : "기울임" }}</UIMenuItem>
      <UIMenuSeparator />
      <UIMenuItem value="reset" :icon="RotateCcw">서식 지우기</UIMenuItem>
    </UIMenu>
    <p :style="{ fontWeight: bold ? 700 : undefined, fontStyle: italic ? 'italic' : undefined }">다음 주 월요일에 배포합니다.</p>
  </div>
</template>

<style scoped>
.document-format { display: grid; gap: var(--ui-space-sm); }
.document-format p { margin: 0; }
</style>
