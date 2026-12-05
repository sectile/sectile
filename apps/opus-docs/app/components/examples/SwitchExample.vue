<script setup lang="ts">
import { ref } from "vue";
import Example, { sizes } from "./SwitchExampleDemo.vue";
import source from "./SwitchExampleDemo.vue?example-code&raw";

const receiveCommentNotifications = ref(true);

const options = sizes.map(value => ({ value, label: value }));

const size = ref<string | null>("md");

const readonly = ref(false);

const disabled = ref(false);
</script>

<template>
  <PlaygroundExample id="switch-example" title="불리언 상태 전환"
    description="스위치를 조작하면 연결한 상태가 갱신됩니다. 크기, 읽기 전용, 비활성 설정을 바꿔 표시와 동작을 확인할 수 있습니다." :source="source">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="size">
        <UISelect v-model="size" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="readonly" size="sm" label="readonly" />
      <UISwitch variant="outline" v-model="disabled" size="sm" label="disabled" />
    </template>
    <Example v-model:size="size" v-model:readonly="readonly" v-model:disabled="disabled" v-model:receive-comment-notifications="receiveCommentNotifications" />
    <template #footer>
      <output>{{ receiveCommentNotifications ? '새 댓글 알림을 받습니다.' : '새 댓글 알림을 받지 않습니다.' }}</output>
    </template>
  </PlaygroundExample>
</template>
