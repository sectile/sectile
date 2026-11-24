<script setup lang="ts">
import { UIDescriptionList, UINumberField, UIWorkspace } from "@connextable/ui";
import { ref, useId } from "vue";

const canvasWidth = 420;
const width = ref<string | null>("120");
const widthId = useId();
const properties = [{ id: "width", label: "가로", controlId: widthId }];
</script>

<template>
  <UIWorkspace label="블록 미리보기" inspector-label="블록 속성">
    <div>
      <hr v-if="width !== null" aria-hidden="true" :style="{ inlineSize: `${Number(width) / canvasWidth * 100}%` }" />
      <output :for="widthId">{{ width === null ? "—" : `${width} px` }}</output>
    </div>
    <template #inspector>
      <UIDescriptionList :items="properties" density="compact">
        <template #value="{ item }">
          <UINumberField :id="item.controlId" v-model="width" min="1" :max="String(canvasWidth)" unit="px" />
        </template>
      </UIDescriptionList>
    </template>
  </UIWorkspace>
</template>
