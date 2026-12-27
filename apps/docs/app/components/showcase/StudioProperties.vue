<script setup lang="ts">
import { defineComponentHandlers, WorkspaceInspectorSection as UIWorkspaceInspectorSection } from '@sectile/opus'
import { useId } from 'vue'
import { posterElementLabels, posterPalettes, type PosterContent, type PosterElement } from './poster-studio-data'

const { selected } = defineProps<{ content: PosterContent; selected: PosterElement | null }>()
const emit = defineEmits<{
  text: [element: PosterElement, value: string]
  palette: [palette: PosterContent['palette']]
  commit: []
}>()
const textId = useId()

const textHandlers = defineComponentHandlers('TextField', {
  'update:modelValue'(value) {
    if (selected && typeof value === 'string') emit('text', selected, value)
  },
})
const paletteHandlers = defineComponentHandlers('Select', {
  'update:modelValue'(value) {
    const palette = posterPalettes.find(item => item.value === value)
    if (palette) emit('palette', palette.value)
  },
})
</script>

<template>
  <div class="studio-properties" @focusout="emit('commit')">
    <UIWorkspaceInspectorSection v-if="selected" :title="posterElementLabels[selected]">
      <UITextField :key="selected" :id="textId" :model-value="content[selected]" :label="posterElementLabels[selected]" :maxlength="selected === 'title' ? 24 : 58"
        :multiline="selected === 'subtitle'" :rows="2" v-bind="textHandlers" />
    </UIWorkspaceInspectorSection>
    <UIWorkspaceInspectorSection title="시안 외양">
      <UIFormField label="배색">
        <UISelect :model-value="content.palette" :options="posterPalettes" v-bind="paletteHandlers" />
      </UIFormField>
    </UIWorkspaceInspectorSection>
  </div>
</template>

<style scoped>
.studio-properties { display: grid; gap: var(--opus-space-lg); }</style>
