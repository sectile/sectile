<script setup lang="ts">
import { ref, shallowRef } from "vue";
import Example, { variants, sampleFile } from "./sources/file-input.vue";

const files = shallowRef<readonly File[]>([sampleFile]);

const options = variants.map(value => ({ value, label: value }));

const variant = ref<string | null>("compact");

const preview = ref(false);

const clearable = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="variant">
        <UISelect v-model="variant" :options="options" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <UISwitch variant="outline" v-model="preview" size="sm" label="preview" />
      <UISwitch variant="outline" v-model="clearable" size="sm" label="clearable" />
    </template>
    <Example v-model:variant="variant" v-model:preview="preview" v-model:clearable="clearable" v-model:files="files" />
    <template #footer><output>{{ files.length ? files.map(file => file.name).join(", ") : "선택한 파일 없음" }}</output></template>
  </PlaygroundExample>
</template>
