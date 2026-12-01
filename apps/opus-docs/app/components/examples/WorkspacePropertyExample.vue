<script setup lang="ts">
import {
  defineComponentHandlers,
  StatusBar as UIStatusBar, StatusBarText as UIStatusBarText,
  WorkspaceHeader as UIWorkspaceHeader, WorkspaceInspector as UIWorkspaceInspector,
  WorkspaceInspectorSection as UIWorkspaceInspectorSection, WorkspaceStage as UIWorkspaceStage,
  WorkspaceToolRail as UIWorkspaceToolRail,
} from "@connextable/ui";
import { Scan } from "@lucide/vue";
import { ref, useId } from "vue";

const maxTitleWidth = 320;
const titleWidth = ref("248");
const showGuides = ref(true);
const tools = ["guides"];
const widthId = useId();
const properties = [{ id: "width", label: "가로", controlId: widthId }];
const widthHandlers = defineComponentHandlers("NumberField", {
  "onUpdate:modelValue"(value) {
    if (value !== null) titleWidth.value = value;
  },
});
</script>

<template>
  <UIWorkspace class="poster-workspace" label="워크숍 포스터 미리보기" inspector-label="제목 영역 속성">
    <template #header>
      <UIWorkspaceHeader title="워크숍 포스터" />
    </template>
    <template #tools>
      <UIWorkspaceToolRail label="포스터 도구" :items="tools">
        <UIToolbarItem value="guides" :pressed="showGuides" :icon="Scan" label="안전 여백 표시" title="안전 여백 표시"
          @click="showGuides = !showGuides" />
      </UIWorkspaceToolRail>
    </template>
    <UIWorkspaceStage>
      <div class="poster-stage">
        <article class="poster" :data-guides="showGuides || undefined" aria-label="가을 디자인 워크숍 포스터">
          <div class="poster__content">
            <p class="poster__date">10월 17일, 성수 스튜디오</p>
            <p class="poster__title" :style="{ inlineSize: `${Number(titleWidth) / maxTitleWidth * 100}%` }">
              가을 디자인 워크숍
            </p>
          </div>
        </article>
      </div>
    </UIWorkspaceStage>
    <template #inspector>
      <UIWorkspaceInspector title="제목 영역">
        <UIWorkspaceInspectorSection title="크기">
          <UIDescriptionList :items="properties" density="compact">
            <template #value="{ item }">
              <UINumberField :id="item.controlId" :model-value="titleWidth" min="120" :max="String(maxTitleWidth)" unit="px"
                v-bind="widthHandlers" />
            </template>
          </UIDescriptionList>
        </UIWorkspaceInspectorSection>
      </UIWorkspaceInspector>
    </template>
    <template #status>
      <UIStatusBar>
        <template #leading><UIStatusBarText label="캔버스 크기" text="360 × 220 px" /></template>
        <template #trailing><UIStatusBarText role="status" :text="`제목 너비 ${titleWidth} px`" /></template>
      </UIStatusBar>
    </template>
  </UIWorkspace>
</template>

<style scoped>
.poster-workspace {
  --ui-workspace-height: auto;
  --ui-workspace-mobile-stage-height: 21rem;
  --ui-workspace-inspector-width: min(15rem, 32cqi);
}

.poster-stage {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  min-block-size: clamp(var(--ui-workspace-mobile-stage-height), 50cqi, 24rem);
  padding: var(--ui-space-md);
}

.poster {
  --poster-inline-inset: 5.5556%;

  box-sizing: border-box;
  container-type: inline-size;
  position: relative;
  display: grid;
  align-content: center;
  inline-size: min(100%, var(--poster-max-width, 30rem));
  aspect-ratio: 360 / 220;
  padding-block: var(--ui-space-md);
  border: 1px solid var(--ui-color-border);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.poster::before {
  position: absolute;
  inset: 8% var(--poster-inline-inset);
  border: 1px dashed currentColor;
  opacity: 0;
  pointer-events: none;
  content: "";
}

.poster[data-guides]::before {
  opacity: 0.35;
}

.poster__content {
  display: grid;
  gap: var(--ui-space-sm);
  margin-inline: var(--poster-inline-inset);
}

.poster__date,
.poster__title {
  margin: 0;
}

.poster__date {
  font-size: var(--ui-font-size-metadata);
}

.poster__title {
  box-sizing: border-box;
  outline: 1px solid currentColor;
  outline-offset: 2px;
  font-size: clamp(0.875rem, 6.67cqi, 2.75rem);
  font-weight: 700;
  line-height: 1.15;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
