<script setup lang="ts">
import { DisclosureRoot, DisclosureTrigger } from '@sectile/vue/disclosure'
import { useLayoutBasis } from '@sectile/vue/layout-basis'
import { computed, h, nextTick, ref, shallowRef, useId, useTemplateRef, watch, type FunctionalComponent } from 'vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UIButton from '../button/UIButton.vue'
import UIIconButton from '../button/UIIconButton.vue'
import UIDisclosureContent from '../disclosure/UIDisclosureContent.vue'
import UIScrollArea from '../scroll/UIScrollArea.vue'
import { SidebarCollapseIcon, SidebarExpandIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { defineRecipe } from '../shared/recipe-variants'
import { useDashboardSidebar } from './dashboard-sidebar.context'
import { dashboardMessages } from './dashboard.messages'

const sidebarRecipe = defineRecipe({
  slots: { content: { class: 'opus-dashboard-sidebar__content' } },
  variants: {
    header: { present: { content: { 'data-has-header': 'true' } } },
  },
})

const { label, fade, toggleTarget, toggleButtonStyle, togglePlacement = 'top' } = defineProps<{
  label: string
  fade?: boolean
  /** 접기 버튼을 사이드바 밖의 이 요소로 옮깁니다. 지정하면 `togglePlacement`보다 우선합니다. */
  toggleTarget?: HTMLElement | null
  toggleButtonStyle?: Pick<InstanceType<typeof UIButton>['$props'], 'size' | 'variant'>
  /** 접기 버튼을 머리글 옆(`top`)이나 사이드바 맨 아래(`bottom`)에 둡니다. 접힌 상태에서도 맨 아래에 계속 보입니다. */
  togglePlacement?: 'top' | 'bottom'
}>()

const sidebar = useDashboardSidebar()
const collapsed = computed(() => sidebar?.collapsed.value ?? false)
const collapsible = computed(() => sidebar?.collapsible.value ?? false)
const messages = useMessages('dashboard', dashboardMessages)
const toggleAtBottom = computed(() => togglePlacement === 'bottom' && !toggleTarget)
// Both directions are rendered and the styles pick one, so a restored collapsed state shows the right arrow before hydration.
const ToggleIcon: FunctionalComponent = props => [
  h(SidebarCollapseIcon, { ...props, class: 'opus-dashboard-sidebar__collapse-icon' }),
  h(SidebarExpandIcon, { ...props, class: 'opus-dashboard-sidebar__expand-icon' }),
]
ToggleIcon.inheritAttrs = false
const collapseLabel = computed(() => collapsed.value ? messages.value.expand(label) : messages.value.collapse(label))
const navigationId = useId()
const open = ref(false)
const root = useTemplateRef<InstanceType<typeof DisclosureRoot>>('root')
const toggle = useTemplateRef<InstanceType<typeof UIButton>>('toggle')
const collapseToggle = useTemplateRef<InstanceType<typeof UIIconButton>>('collapseToggle')
const navigation = useTemplateRef<HTMLElement>('navigation')
const navigationScroll = useTemplateRef<InstanceType<typeof UIScrollArea>>('navigationScroll')
const currentDestination = shallowRef<HTMLElement>()

// The narrow mode is a container query; until it is measured the layout stays pending.
const basisProbe = useTemplateRef<HTMLSpanElement>('basis')
// The probe renders directly inside the sidebar root, so its parent is the observed boundary.
const basis = useLayoutBasis(() => {
  const probe = basisProbe.value, element = probe?.parentElement
  return probe && element ? { element, marker: probe, property: '--opus-dashboard-sidebar-narrow' } : undefined
})
const narrow = computed(() => basis.value.projection === undefined ? undefined : basis.value.projection === '1')

watch([collapsed, () => toggleTarget], ([compact, target], [wasCompact, previousTarget]) => {
  const button = collapseToggle.value?.$el
  if (!(button instanceof HTMLElement)) return
  const active = button.ownerDocument.activeElement
  const element = root.value?.$el
  const restoreToggleFocus = active === button && target !== previousTarget
  const focusFromSidebar = compact && !wasCompact && active !== button && element instanceof HTMLElement && element.contains(active)
  if (restoreToggleFocus || focusFromSidebar) {
    void nextTick(() => button.focus({ preventScroll: true }))
  }
})

watch(navigation, (element, _, onCleanup) => {
  currentDestination.value = undefined
  if (!element) return

  const updateCurrent = () => {
    const destinations = [...element.querySelectorAll<HTMLElement>(':is(a[href], button)[aria-current]:not([aria-current="false"], [aria-current=""])')]
      .filter(item => !item.closest('[hidden], [inert], [aria-hidden="true"]'))
    currentDestination.value = destinations.find(item => item.getAttribute('aria-current') === 'page') ?? destinations[0]
  }

  const observer = new MutationObserver(updateCurrent)
  observer.observe(element, {
    childList: true,
    subtree: true,
    attributeFilter: ['aria-current', 'aria-hidden', 'hidden', 'inert'],
  })
  updateCurrent()
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

// Compare the destination and viewport height even when scrolling replaces the state snapshot.
watch([() => currentDestination.value, () => navigationScroll.value?.state.height], ([item, height]) => {
  if (item && height) navigationScroll.value?.scrollToElement(item, { axis: 'vertical' })
}, { flush: 'post' })

defineExpose({
  scrollNavigationToTop() {
    navigationScroll.value?.scrollToEdge('top', 'instant')
  },
})

function closeNavigation() {
  if (!open.value) return
  open.value = false

  const button = toggle.value?.$el
  if (button instanceof HTMLButtonElement && button.getClientRects().length) {
    button.focus({ preventScroll: true })
  }
}

function onNavigationClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('a[href], button[aria-current]:not([aria-current="false"]), button[data-dashboard-destination]')) {
    closeNavigation()
  }
}
</script>

<template>
  <DisclosureRoot ref="root" :model-value="!narrow || open" as="aside" class="opus-dashboard-sidebar"
    :data-collapsed="collapsed || undefined" :data-collapsible="collapsible || undefined" :data-layout-pending="narrow === undefined || undefined"
    @update:model-value="open = $event" @keydown.esc="closeNavigation">
    <span ref="basis" class="opus-dashboard-sidebar__basis" aria-hidden="true" />
    <div class="opus-dashboard-sidebar__top" :class="{ 'opus-dashboard-sidebar__top--collapsible': collapsible }">
      <div v-if="$slots['header'] || (collapsible && $slots['collapsed-header'])" class="opus-dashboard-sidebar__header"
        :data-has-collapsed-header="Boolean($slots['collapsed-header']) || undefined">
        <div v-if="$slots['header']" class="opus-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
          <div class="opus-dashboard-sidebar__slot-clip"><slot name="header" /></div>
        </div>
        <div v-if="collapsible && $slots['collapsed-header']" class="opus-dashboard-sidebar__slot opus-dashboard-sidebar__compact-header"
          :data-folded="!collapsed || undefined" :inert="!collapsed || undefined">
          <div class="opus-dashboard-sidebar__slot-clip"><slot name="collapsed-header" /></div>
        </div>
      </div>
      <Teleport v-if="collapsible && !toggleAtBottom" :to="toggleTarget ?? 'body'" :disabled="!toggleTarget">
        <UIIconButton ref="collapseToggle" class="opus-dashboard-sidebar__collapse"
          :size="toggleButtonStyle?.size ?? 'md'" :variant="toggleButtonStyle?.variant ?? 'ghost'" layout="neutral-icon"
          :icon="ToggleIcon" :data-collapsed="collapsed || undefined" :label="collapseLabel" :title="collapseLabel"
          :aria-expanded="!collapsed" :aria-controls="navigationId" @click="sidebar?.setCollapsed(!collapsed)" />
      </Teleport>
      <DisclosureTrigger as-child>
        <UIButton ref="toggle" class="opus-dashboard-sidebar__toggle opus-opening-trigger" variant="outline" layout="sidebar-toggle">
          {{ label }}
          <template #trailing><UIOpeningIcon /></template>
        </UIButton>
      </DisclosureTrigger>
    </div>
    <UIDisclosureContent v-bind="sidebarRecipe({ header: $slots['navigation-header'] ? 'present' : undefined }).content" flush>
      <nav :id="navigationId" ref="navigation" class="opus-dashboard-sidebar__navigation" :aria-label="label" @click="onNavigationClick">
        <UIScrollArea ref="navigationScroll" class="opus-dashboard-sidebar__navigation-scroll" :fade="fade" :tabindex="-1">
          <template v-if="$slots['navigation-header']" #header>
            <div class="opus-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
              <div class="opus-dashboard-sidebar__slot-clip">
                <div class="opus-dashboard-sidebar__navigation-header"><slot name="navigation-header" /></div>
              </div>
            </div>
          </template>
          <div class="opus-dashboard-sidebar__navigation-items"><slot /></div>
        </UIScrollArea>
      </nav>
      <div v-if="$slots['footer']" class="opus-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
        <div class="opus-dashboard-sidebar__slot-clip">
          <div class="opus-dashboard-sidebar__footer"><slot name="footer" /></div>
        </div>
      </div>
    </UIDisclosureContent>
    <div v-if="collapsible && toggleAtBottom" class="opus-dashboard-sidebar__bottom">
      <UIIconButton ref="collapseToggle" class="opus-dashboard-sidebar__collapse"
        :size="toggleButtonStyle?.size ?? 'md'" :variant="toggleButtonStyle?.variant ?? 'ghost'" layout="neutral-icon"
        :icon="ToggleIcon" :data-collapsed="collapsed || undefined" :label="collapseLabel" :title="collapseLabel"
        :aria-expanded="!collapsed" :aria-controls="navigationId" @click="sidebar?.setCollapsed(!collapsed)" />
    </div>
  </DisclosureRoot>
</template>

<style scoped>
/* Layout basis probe: its inline size follows the narrow projection, so a flip is observed. */
.opus-dashboard-sidebar__basis {
  position: absolute;
  inline-size: calc(1px + var(--opus-dashboard-sidebar-narrow) * 1px);
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  pointer-events: none;
}

.opus-dashboard-sidebar {
  --opus-dashboard-sidebar-narrow: 0;

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  block-size: 100%;
  border-inline-end: 1px solid var(--opus-dashboard-sidebar-divider, var(--opus-dashboard-sidebar-default-divider, var(--opus-color-divider)));
  background: var(--opus-dashboard-sidebar-background, var(--opus-dashboard-sidebar-default-background, var(--opus-color-surface)));
}

.opus-dashboard-sidebar__header {
  padding: var(--opus-space-xl) var(--opus-space-lg) var(--opus-space-lg);
  overflow-wrap: anywhere;
}

.opus-dashboard-sidebar__top:has(+ .opus-dashboard-sidebar__content[data-has-header]) .opus-dashboard-sidebar__header {
  padding-block-end: 0;
}

.opus-dashboard-sidebar .opus-dashboard-sidebar__toggle {
  display: none;
}

.opus-dashboard-sidebar__navigation {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-block-size: 0;
}

.opus-dashboard-sidebar__navigation-header {
  flex: none;
  padding: var(--opus-space-md);
}

.opus-dashboard-sidebar__navigation-scroll {
  --opus-scroll-area-max-height: none;
  --opus-scroll-area-border: 0;
  --opus-scroll-area-radius: 0;
  --opus-scroll-area-background: transparent;
  --opus-scroll-area-overscroll: contain;
  flex: 1 1 auto;
  min-block-size: 0;
}

.opus-dashboard-sidebar__navigation-items {
  display: flex;
  flex-direction: column;
  gap: var(--opus-space-2xl);
  padding: var(--opus-space-md);
}

.opus-dashboard-sidebar__content[data-has-header] .opus-dashboard-sidebar__navigation-items {
  padding-block-start: 0;
}

.opus-dashboard-sidebar__footer {
  padding: 0.875rem var(--opus-space-lg);
  border-block-start: 1px solid var(--opus-color-divider);
  overflow-wrap: anywhere;
}

.opus-dashboard-sidebar__slot,
.opus-dashboard-sidebar__slot-clip {
  display: contents;
}

.opus-dashboard-sidebar__compact-header {
  display: none;
}

/* The bottom toggle row only exists beside the rail; a stacked sidebar opens and closes through its disclosure. */
.opus-dashboard-sidebar__bottom {
  display: none;
}

@container opus-dashboard (inline-size > 42rem) {
  .opus-dashboard-sidebar > .opus-dashboard-sidebar__content,
  .opus-dashboard-sidebar__content > :deep(.opus-expandable-clip) {
    display: contents;
  }

  .opus-dashboard-sidebar__top--collapsible {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--opus-space-sm) var(--opus-space-md) 0;
  }

  .opus-dashboard-sidebar__top--collapsible .opus-dashboard-sidebar__header {
    flex: 1;
    min-inline-size: 0;
    padding: 0;
    overflow: clip;
  }

  .opus-dashboard-sidebar .opus-dashboard-sidebar__collapse {
    flex: none;
    margin-inline-start: auto;
  }

  .opus-dashboard-sidebar__bottom {
    display: flex;
    flex: none;
    justify-content: flex-end;
    padding: var(--opus-space-sm) var(--opus-space-md);
  }

  /* On the rail the toggle takes the footprint of a navigation item, so its gaps to the rail edges match the items' and the header's. */
  .opus-dashboard-sidebar[data-collapsed] .opus-dashboard-sidebar__bottom {
    justify-content: center;
  }

  /* A fixed square, not the row's width: the collapsed state applies at once while the rail is still wide, and a button that
   * fills the row would swell to the old width before shrinking with the rail. */
  .opus-dashboard-sidebar[data-collapsed] .opus-dashboard-sidebar__bottom > .opus-dashboard-sidebar__collapse {
    flex: none;
    inline-size: var(--opus-dashboard-nav-item-height, var(--opus-control-height-md));
    min-block-size: var(--opus-dashboard-nav-item-height, var(--opus-control-height-md));
  }

  /* The row aligns its button itself, so the header row's push to the end must not apply here. */
  .opus-dashboard-sidebar .opus-dashboard-sidebar__bottom > .opus-dashboard-sidebar__collapse {
    margin-inline-start: 0;
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__slot {
    display: grid;
    flex: none;
    grid-template-rows: 1fr;
    transition: grid-template-rows var(--opus-motion-standard) var(--opus-ease-out),
      opacity var(--opus-motion-standard) var(--opus-ease-out), visibility 0s;
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__slot[data-folded] {
    grid-template-rows: 0fr;
    opacity: 0;
    visibility: hidden;
    transition-delay: 0s, 0s, var(--opus-motion-standard);
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__slot-clip {
    display: block;
    min-block-size: 0;
    overflow: clip;
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__compact-header > .opus-dashboard-sidebar__slot-clip {
    display: grid;
    justify-items: center;
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__header:not([data-has-collapsed-header]) > .opus-dashboard-sidebar__slot {
    grid-template-rows: 1fr;
  }

  /* The expanded and collapsed headers share one cell and only cross-fade, so neither one slides in from below. */
  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__header[data-has-collapsed-header] {
    display: grid;
  }

  .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__header[data-has-collapsed-header] > .opus-dashboard-sidebar__slot {
    grid-area: 1 / 1;
    grid-template-rows: 1fr;
  }

  /* A restored collapsed state (see sidebarCollapsedRestoreAttribute) looks like [data-collapsed] before the component holds it. */
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__slot:not(.opus-dashboard-sidebar__compact-header) {
    grid-template-rows: 0fr;
    opacity: 0;
    visibility: hidden;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__header:not([data-has-collapsed-header]) > .opus-dashboard-sidebar__slot {
    grid-template-rows: 1fr;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__header > .opus-dashboard-sidebar__compact-header {
    grid-template-rows: 1fr;
    opacity: 1;
    visibility: visible;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__bottom {
    justify-content: center;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar[data-collapsible] .opus-dashboard-sidebar__bottom > .opus-dashboard-sidebar__collapse {
    flex: 1;
    min-block-size: var(--opus-dashboard-nav-item-height, var(--opus-control-height-md));
  }
}

.opus-dashboard-sidebar__collapse :deep(.opus-dashboard-sidebar__expand-icon),
.opus-dashboard-sidebar__collapse[data-collapsed] :deep(.opus-dashboard-sidebar__collapse-icon) {
  display: none;
}

.opus-dashboard-sidebar__collapse[data-collapsed] :deep(.opus-dashboard-sidebar__expand-icon) {
  display: block;
}

@container opus-dashboard (inline-size > 42rem) {
  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar__collapse :deep(.opus-dashboard-sidebar__collapse-icon) {
    display: none;
  }

  [data-opus-sidebar-collapsed] .opus-dashboard-sidebar__collapse :deep(.opus-dashboard-sidebar__expand-icon) {
    display: block;
  }
}

@container opus-dashboard (inline-size <= 42rem) {
  .opus-dashboard-sidebar {
    --opus-dashboard-sidebar-narrow: 1;

    block-size: auto;
    border-inline-end: 0;
    border-block-end: 1px solid var(--opus-dashboard-sidebar-divider, var(--opus-dashboard-sidebar-default-divider, var(--opus-color-divider)));
  }

  .opus-dashboard-sidebar__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--opus-space-sm);
    padding: var(--opus-space-md) var(--opus-space-lg);
  }

  .opus-dashboard-sidebar__header {
    padding: 0;
  }

  .opus-dashboard-sidebar .opus-dashboard-sidebar__collapse { display: none; }

  .opus-dashboard-sidebar[data-layout-pending] > .opus-dashboard-sidebar__content {
    display: none;
  }

  .opus-dashboard-sidebar .opus-dashboard-sidebar__toggle {
    display: inline-flex;
    margin-inline-start: auto;
  }

  .opus-dashboard-sidebar__navigation {
    max-block-size: 55dvh;
  }

  .opus-dashboard-sidebar__navigation-header {
    padding-block-start: 0;
  }
}
</style>
