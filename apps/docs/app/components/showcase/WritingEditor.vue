<script setup lang="ts">
import { defineComponentHandlers, defineTheme, useOverlay, useShortcuts, type CommandPaletteGroup, type CommandPaletteItem } from '@sectile/opus'
import { FileText, FolderOpen, PanelLeft, PanelRight, Plus, Save, Search, Sparkles, X } from '@lucide/vue'
import { computed, ref, useTemplateRef } from 'vue'
import WritingAssistant from './WritingAssistant.vue'
import { folders, writingFiles } from './writing-editor-data'

const theme = defineTheme({ density: 'compact' })

const files = ref(writingFiles.map(file => ({ ...file, saved: file.text })))
const opened = ref(['notes', 'start'])
const activeId = ref('notes')
const showFiles = ref(true)
const showAssistant = ref(true)
const filesPanel = useOverlay()
const openFiles = filesPanel.bind(() => undefined)
const expanded = ref<string[]>(folders.map(folder => folder.id))
const root = useTemplateRef<{ $el: HTMLElement }>('root')
const area = () => root.value?.$el ?? null

const active = computed(() => files.value.find(file => file.id === activeId.value && opened.value.includes(file.id)))
const tabs = computed(() => opened.value.flatMap(id => files.value.filter(file => file.id === id).map(file => ({ value: id, label: file.name }))))
const changed = computed(() => new Set(files.value.filter(file => file.text !== file.saved).map(file => file.id)))
const nodes = computed(() => [
  ...folders.map(folder => ({ id: folder.id as string, parentID: null, label: folder.label, icon: FolderOpen })),
  ...files.value.map(file => ({ id: file.id, parentID: file.folder, label: file.name, icon: FileText })),
])
const location = computed(() => active.value
  ? [{ label: folders.find(folder => folder.id === active.value?.folder)?.label ?? '' }, { label: active.value.name }]
  : [])
const letters = computed(() => active.value ? [...active.value.text.replace(/\s/gu, '')].length : 0)

function open(id: string) {
  if (!opened.value.includes(id)) opened.value = [...opened.value, id]
  activeId.value = id
  void filesPanel.close()
}

function close(id: string) {
  const index = opened.value.indexOf(id)
  opened.value = opened.value.filter(item => item !== id)
  if (activeId.value === id) activeId.value = opened.value[index] ?? opened.value[index - 1] ?? ''
}

function save() {
  if (active.value) active.value.saved = active.value.text
}

let nextFile = 1
function create() {
  const number = nextFile++
  const id = `new-${number}`
  files.value.push({ id, folder: 'guide', name: `새 문서 ${number}.md`, text: '', saved: '' })
  open(id)
}

function edit(text: string) {
  if (active.value) active.value.text = text
}

const treeHandlers = defineComponentHandlers('TreeView', {
  'update:modelValue'(value) {
    if (typeof value === 'string' && files.value.some(file => file.id === value)) open(value)
  },
})
const tabHandlers = defineComponentHandlers('Tabs', {
  reorderRequest(values) {
    opened.value = [...values]
  },
})

const groups = computed<readonly CommandPaletteGroup<CommandPaletteItem>[]>(() => [
  { id: 'files', label: '문서 열기', items: files.value.map(file => ({
    id: `open:${file.id}`, label: file.name, icon: FileText, description: folders.find(folder => folder.id === file.folder)?.label ?? '',
  })) },
  { id: 'commands', label: '명령', items: [
    { id: 'save', label: '저장', icon: Save },
    { id: 'create', label: '새 문서', icon: Plus },
    { id: 'files', label: showFiles.value ? '문서 목록 숨기기' : '문서 목록 보기', icon: PanelLeft },
    { id: 'assistant', label: showAssistant.value ? '도우미 숨기기' : '도우미 보기', icon: PanelRight },
  ] },
])
const commands: Record<string, () => void> = {
  save,
  create,
  files() { showFiles.value = !showFiles.value },
  assistant() { showAssistant.value = !showAssistant.value },
}

function invoke(item: CommandPaletteItem) {
  if (item.id.startsWith('open:')) open(item.id.slice(5))
  else commands[item.id]?.()
}

useShortcuts({ 'Mod+S': { handler: save, allowInEditable: true } }, { target: area })
</script>

<template>
  <UIThemeProvider ref="root" as="main" class="writing-editor" :theme="theme" aria-label="문서 편집기">
    <UIWorkspace label="문서" inspector-label="도우미">
      <template #header>
        <UIWorkspaceHeader title="모루 문서">
          <template #leading>
            <UIToggleButton v-model="showFiles" class="writing-wide" :icon="PanelLeft" label="문서 목록" size="sm" variant="ghost" />
            <div class="writing-narrow">
              <UIIconButton :icon="PanelLeft" label="문서 목록 열기" size="sm" variant="ghost" aria-haspopup="dialog" :action="openFiles" />
              <UISheet :controller="filesPanel" title="문서 목록">
                <template #body>
                  <UITreeView v-model:expanded-values="expanded" :model-value="active?.id ?? null" :nodes="nodes" flush label="문서" v-bind="treeHandlers" />
                </template>
              </UISheet>
            </div>
          </template>
          <template #trailing>
            <UICommandPalette :groups="groups" :shortcut-target="root?.$el ?? null" label="문서와 명령 검색" @invoke="invoke">
              <template #trigger>
                <UIButton :icon="Search" size="sm" variant="outline" aria-keyshortcuts="Control+K Meta+K">
                  검색 <UIKbd shortcut="Mod+K" aria-hidden="true" />
                </UIButton>
              </template>
            </UICommandPalette>
            <UIToggleButton v-model="showAssistant" class="writing-wide" :icon="PanelRight" label="도우미" size="sm" variant="ghost" />
            <div class="writing-narrow">
              <UISheet title="도우미">
                <template #trigger><UIIconButton :icon="Sparkles" label="도우미 열기" size="sm" variant="ghost" /></template>
                <template #body>
                  <div class="writing-assistant-sheet">
                    <WritingAssistant :file="active?.name ?? '문서'" :text="active?.text ?? ''" @change="edit" />
                  </div>
                </template>
              </UISheet>
            </div>
          </template>
        </UIWorkspaceHeader>
      </template>

      <div class="writing-body" :data-files="showFiles || undefined">
        <aside v-if="showFiles" class="writing-files" aria-label="문서 목록">
          <div class="writing-files__heading">
            <strong>문서</strong>
            <UIIconButton :icon="Plus" label="새 문서" size="xs" variant="ghost" @click="create" />
          </div>
          <UITreeView v-model:expanded-values="expanded" :model-value="active?.id ?? null" :nodes="nodes" flush size="sm" label="문서" v-bind="treeHandlers" />
        </aside>
        <UITabs v-model="activeId" class="writing-tabs" :items="tabs" reorderable label="열어 둔 문서" size="sm" v-bind="tabHandlers">
          <template #tab="{ item }">
            {{ item.label }}<span v-if="changed.has(item.value)" class="writing-changed" role="img" aria-label="저장 안 됨" />
          </template>
          <template #tab-end="{ item }">
            <UIIconButton :icon="X" :label="`${item.label} 닫기`" size="xs" variant="ghost" @click="close(item.value)" />
          </template>
          <template #panel="{ item }">
            <div v-if="active?.id === item.value" class="writing-document">
              <div class="writing-location">
                <UIBreadcrumb :items="location" size="sm" truncate label="문서 위치" />
                <UIButton :icon="Save" size="xs" variant="ghost" :disabled="!changed.has(active.id)" aria-keyshortcuts="Control+S Meta+S" @click="save">
                  저장 <UIKbd shortcut="Mod+S" aria-hidden="true" />
                </UIButton>
              </div>
              <textarea :value="active.text" class="writing-text opus-scrollbar" spellcheck="false" :aria-label="active.name"
                @input="edit(($event.target as HTMLTextAreaElement).value)" />
            </div>
          </template>
          <template #empty>
            <div class="writing-empty">
              <p>열어 둔 문서가 없습니다.</p>
              <UIButton :icon="Plus" variant="outline" @click="create">새 문서</UIButton>
            </div>
          </template>
        </UITabs>
      </div>

      <template v-if="showAssistant" #inspector>
        <div class="writing-assistant">
          <strong class="writing-assistant__heading">도우미</strong>
          <WritingAssistant :file="active?.name ?? '문서'" :text="active?.text ?? ''" @change="edit" />
        </div>
      </template>

      <template #status>
        <UIStatusBar>
          <template #leading>
            <UIStatusBarText :text="changed.size ? `저장 안 된 문서 ${changed.size}개` : '모두 저장됨'" :tone="changed.size ? 'warning' : 'neutral'" />
          </template>
          <template #trailing>
            <UIStatusBarText v-if="active" :text="`${letters}자`" label="공백을 뺀 글자 수" />
            <UIStatusBarText text="Markdown" />
          </template>
        </UIStatusBar>
      </template>
    </UIWorkspace>
  </UIThemeProvider>
</template>

<style scoped>
.writing-editor {
  --opus-workspace-height: 100%;

  block-size: 100%;
  min-block-size: 0;
}

.writing-narrow { display: none; }

.writing-body { display: grid; grid-template-columns: minmax(0, 1fr); block-size: 100%; min-block-size: 0; }
.writing-body[data-files] { grid-template-columns: 14rem minmax(0, 1fr); }

.writing-files { min-inline-size: 0; overflow: auto; border-inline-end: 1px solid var(--opus-color-divider); background: var(--opus-color-canvas); }

.writing-files__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-block-size: var(--opus-control-size-height, 2rem);
  padding: var(--opus-space-xs) var(--opus-space-sm) var(--opus-space-xs) var(--opus-space-md);
  font-size: var(--opus-font-size-caption);
  color: var(--opus-color-text-muted);
}

.writing-tabs { block-size: 100%; min-inline-size: 0; background: var(--opus-color-surface); }

.writing-changed {
  display: inline-block;
  inline-size: 0.5em;
  block-size: 0.5em;
  margin-inline-start: 0.5em;
  border-radius: var(--opus-radius-full);
  background: currentColor;
}

.writing-document { display: grid; grid-template-rows: auto minmax(0, 1fr); block-size: 100%; min-block-size: 0; }
.writing-location { display: flex; align-items: center; justify-content: space-between; gap: var(--opus-space-sm); padding: var(--opus-space-2xs) var(--opus-space-sm) var(--opus-space-2xs) var(--opus-space-lg); }

.writing-text {
  box-sizing: border-box;
  inline-size: 100%;
  min-block-size: 0;
  padding: var(--opus-space-md) max(var(--opus-space-lg), calc((100% - 44rem) / 2)) var(--opus-space-xl);
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--opus-color-text);
  font: 400 var(--opus-font-size-body)/1.8 var(--opus-font-sans);
  resize: none;
}

.writing-empty { display: grid; place-content: center; justify-items: center; gap: var(--opus-space-sm); block-size: 100%; color: var(--opus-color-text-muted); }
.writing-empty p { margin: 0; }

.writing-assistant { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--opus-space-sm); block-size: 100%; min-block-size: 0; }
.writing-assistant__heading { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); }
.writing-assistant-sheet { block-size: min(32rem, 70dvh); }

@container opus-workspace (inline-size <= 39rem) {
  .writing-wide { display: none; }
  .writing-narrow { display: block; }
  .writing-body[data-files] { grid-template-columns: minmax(0, 1fr); }
  .writing-files, .writing-editor :deep(.opus-workspace__inspector) { display: none; }
  .writing-editor :deep(.opus-workspace__body) { grid-template-rows: minmax(0, 1fr); }
  .writing-editor :deep(.opus-workspace__stage) { block-size: 100%; }
}
</style>
