<script setup lang="ts">
import { computed, ref } from "vue";
import { vueExampleCode } from "~/utils/vue-example-templates";

const receiveCommentNotifications = ref(true);
const sizes = ["sm", "md", "lg"] as const;
const options = sizes.map(value => ({ value, label: value }));
const size = ref<string | null>("md");
const readonly = ref(false);
const disabled = ref(false);
const attributes = computed(() => ({
  label: "댓글 알림",
  variant: "outline" as const,
  size: sizes.find(value => value === size.value),
  readonly: readonly.value || undefined,
  disabled: disabled.value || undefined,
}));
const code = computed(() => vueExampleCode("UISwitch", {
  script: [
    'import { ref } from "vue"',
    "",
    "const receiveCommentNotifications = ref(true)",
  ],
  attributes: { "v-model": "receiveCommentNotifications", ...attributes.value },
}));
</script>

<template>
  <PlaygroundExample
    id="switch-example"
    title="불리언 상태 전환"
    description="v-model에 불리언을 연결하면 스위치를 조작할 때마다 켜짐 상태가 갱신됩니다."
    :code="code"
  >
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="size">
        <UISelect v-model="size" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <UISwitch v-model="receiveCommentNotifications" v-bind="attributes" />
    <template #footer>
      <output>{{ receiveCommentNotifications ? '새 댓글 알림을 받습니다.' : '새 댓글 알림을 받지 않습니다.' }}</output>
    </template>
  </PlaygroundExample>
</template>
