<script setup lang="ts">
import { Check } from "@lucide/vue";
import { UITagsInput } from "@connextable/ui";
import { ref } from "vue";

const tags = ref<readonly string[]>(["승인", "검토"]);
</script>

<template>
  <UITagsInput v-model="tags" label="워크플로 태그" placeholder="상태 추가" size="sm" variant="soft" clearable>
    <template #tag-icon="{ tag }">
      <Check v-if="tag === '승인'" />
    </template>
  </UITagsInput>
</template>
