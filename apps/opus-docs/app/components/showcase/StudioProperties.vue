<script setup lang="ts">
import { WorkspaceInspectorSection as UIWorkspaceInspectorSection } from "@connextable/ui";
import { useId } from "vue";
import { posterElementLabels, posterPalettes, type PosterContent, type PosterElement } from "./poster-studio-data";

defineProps<{ content: PosterContent; selected: PosterElement | null }>();
const emit = defineEmits<{
  text: [element: PosterElement, value: string];
  palette: [palette: PosterContent["palette"]];
  commit: [];
}>();
const textId = useId();
const paletteId = useId();

function changePalette(value: string | null) {
  const palette = posterPalettes.find(item => item.value === value);
  if (palette) emit("palette", palette.value);
}
</script>

<template>
  <div class="studio-properties" @focusout="emit('commit')">
    <UIWorkspaceInspectorSection v-if="selected" :title="posterElementLabels[selected]">
      <UIInput :key="selected" :id="textId" :model-value="content[selected]" :label="posterElementLabels[selected]" :maxlength="selected === 'title' ? 24 : 58"
        :multiline="selected === 'subtitle'" :rows="2" @update:model-value="value => selected && emit('text', selected, value)" />
    </UIWorkspaceInspectorSection>
    <UIWorkspaceInspectorSection title="시안 외양">
      <div class="studio-property">
        <label :for="paletteId">배색</label>
        <UISelect :id="paletteId" :model-value="content.palette" @update:model-value="changePalette" :options="posterPalettes" />
      </div>
    </UIWorkspaceInspectorSection>
  </div>
</template>

<style scoped>
.studio-properties { display: grid; gap: var(--ui-space-lg); }
.studio-property { display: grid; gap: var(--ui-space-xs); }
.studio-property label { font-size: var(--ui-font-size-body-sm); font-weight: 600; }
</style>
