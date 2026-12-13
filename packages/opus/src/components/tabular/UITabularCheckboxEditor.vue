<script setup lang="ts">
import { computed } from 'vue'
import UICheckboxBox from '../selection/UICheckboxBox.vue'
import { useTabularEditorParts } from './tabular.editing'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** The column this editor writes; the row is the one the editor is rendered in. */
  column: string
  rowID?: string
  /** What leaving the editor does: commit it (default), cancel it or leave it open. */
  blur?: 'commit' | 'cancel' | 'keep'
  /** `change` (default) commits each toggle at once; `settle` waits for Enter or a blur. */
  commitOn?: 'settle' | 'change'
}>(), { commitOn: 'change' })

const { Editor, editorTabIndex } = useTabularEditorParts('UITabularCheckboxEditor')
const options = computed(() => ({
  column: props.column,
  ...(props.rowID === undefined ? {} : { rowID: props.rowID }),
  commitOn: props.commitOn,
  ...(props.blur === undefined ? {} : { blur: props.blur }),
}))
</script>

<template>
  <UICheckboxBox>
    <template #control>
      <component :is="Editor" v-bind="options" as-child>
        <input class="opus-checkbox__control" type="checkbox" :tabindex="editorTabIndex" v-bind="$attrs">
      </component>
    </template>
  </UICheckboxBox>
</template>
