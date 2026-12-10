<script setup lang="ts">
import { PanelLeftClose, PanelLeftOpen } from '@lucide/vue'
import { DisclosureRoot, DisclosureTrigger } from '@sectile/vue/disclosure'
import { useLayoutBasis } from '@sectile/vue/layout-basis'
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UIButton from '../button/UIButton.vue'
import UIDisclosureContent from '../disclosure/UIDisclosureContent.vue'
import UIScrollArea from '../scroll/UIScrollArea.vue'
import { useMessages } from '../shared/opus.messages'
import { defineRecipe } from '../shared/recipe-variants'
import { useDashboardSidebar } from './dashboard-sidebar.context'
import { dashboardMessages } from './dashboard.messages'

const sidebarRecipe = defineRecipe({
  slots: { content: { class: 'ui-dashboard-sidebar__content' } },
  variants: {
    header: { present: { content: { 'data-has-header': 'true' } } },
  },
})

const { label, fade, toggleTarget, toggleButtonStyle } = defineProps<{
  label: string
  fade?: boolean
  toggleTarget?: HTMLElement | null
  toggleButtonStyle?: Pick<InstanceType<typeof UIButton>['$props'], 'size' | 'variant'>
}>()

const sidebar = useDashboardSidebar()
const collapsed = computed(() => sidebar?.collapsed.value ?? false)
const collapsible = computed(() => sidebar?.collapsible.value ?? false)
const messages = useMessages('dashboard', dashboardMessages)
const collapseLabel = computed(() => collapsed.value ? messages.value.expand(label) : messages.value.collapse(label))
const navigationId = useId()
const open = ref(false)
const root = useTemplateRef<InstanceType<typeof DisclosureRoot>>('root')
const toggle = useTemplateRef<InstanceType<typeof UIButton>>('toggle')
const collapseToggle = useTemplateRef<InstanceType<typeof UIButton>>('collapseToggle')
const navigation = useTemplateRef<HTMLElement>('navigation')
const navigationScroll = useTemplateRef<InstanceType<typeof UIScrollArea>>('navigationScroll')
const currentDestination = shallowRef<HTMLElement>()

// The narrow mode is a container query; until it is measured the layout stays pending.
const basisProbe = useTemplateRef<HTMLSpanElement>('basis')
// The probe renders directly inside the sidebar root, so its parent is the observed boundary.
const basis = useLayoutBasis(() => {
  const probe = basisProbe.value, element = probe?.parentElement
  return probe && element ? { element, marker: probe, property: '--ui-dashboard-sidebar-narrow' } : undefined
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
  <DisclosureRoot ref="root" :model-value="!narrow || open" as="aside" class="ui-dashboard-sidebar"
    :data-collapsed="collapsed || undefined" :data-collapsible="collapsible || undefined" :data-layout-pending="narrow === undefined || undefined"
    @update:model-value="open = $event" @keydown.esc="closeNavigation">
    <span ref="basis" class="ui-dashboard-sidebar__basis" aria-hidden="true" />
    <div class="ui-dashboard-sidebar__top" :class="{ 'ui-dashboard-sidebar__top--collapsible': collapsible }">
      <div v-if="$slots['header'] || (collapsible && $slots['collapsed-header'])" class="ui-dashboard-sidebar__header"
        :data-has-collapsed-header="Boolean($slots['collapsed-header']) || undefined">
        <div v-if="$slots['header']" class="ui-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
          <div class="ui-dashboard-sidebar__slot-clip"><slot name="header" /></div>
        </div>
        <div v-if="collapsible && $slots['collapsed-header']" class="ui-dashboard-sidebar__slot ui-dashboard-sidebar__compact-header"
          :data-folded="!collapsed || undefined" :inert="!collapsed || undefined">
          <div class="ui-dashboard-sidebar__slot-clip"><slot name="collapsed-header" /></div>
        </div>
      </div>
      <Teleport v-if="collapsible" :to="toggleTarget ?? 'body'" :disabled="!toggleTarget">
        <UIButton ref="collapseToggle" class="ui-dashboard-sidebar__collapse"
          :size="toggleButtonStyle?.size" :variant="toggleButtonStyle?.variant ?? 'ghost'" layout="neutral-icon"
          :icon="collapsed ? PanelLeftOpen : PanelLeftClose" :label="collapseLabel" :title="collapseLabel"
          :aria-expanded="!collapsed" :aria-controls="navigationId" @click="sidebar?.setCollapsed(!collapsed)" />
      </Teleport>
      <DisclosureTrigger as-child>
        <UIButton ref="toggle" class="ui-dashboard-sidebar__toggle ui-opening-trigger" variant="outline" layout="sidebar-toggle">
          {{ label }}
          <template #trailing><UIOpeningIcon /></template>
        </UIButton>
      </DisclosureTrigger>
    </div>
    <UIDisclosureContent v-bind="sidebarRecipe({ header: $slots['navigation-header'] ? 'present' : undefined }).content" flush>
      <nav :id="navigationId" ref="navigation" class="ui-dashboard-sidebar__navigation" :aria-label="label" @click="onNavigationClick">
        <UIScrollArea ref="navigationScroll" class="ui-dashboard-sidebar__navigation-scroll" :fade="fade" :tabindex="-1">
          <template v-if="$slots['navigation-header']" #header>
            <div class="ui-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
              <div class="ui-dashboard-sidebar__slot-clip">
                <div class="ui-dashboard-sidebar__navigation-header"><slot name="navigation-header" /></div>
              </div>
            </div>
          </template>
          <div class="ui-dashboard-sidebar__navigation-items"><slot /></div>
        </UIScrollArea>
      </nav>
      <div v-if="$slots['footer']" class="ui-dashboard-sidebar__slot" :data-folded="collapsed || undefined" :inert="collapsed || undefined">
        <div class="ui-dashboard-sidebar__slot-clip">
          <div class="ui-dashboard-sidebar__footer"><slot name="footer" /></div>
        </div>
      </div>
    </UIDisclosureContent>
  </DisclosureRoot>
</template>

<style scoped>
/* Layout basis probe: its inline size follows the narrow projection, so a flip is observed. */
.ui-dashboard-sidebar__basis {
  position: absolute;
  inline-size: calc(1px + var(--ui-dashboard-sidebar-narrow) * 1px);
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  pointer-events: none;
}

.ui-dashboard-sidebar {
  --ui-dashboard-sidebar-narrow: 0;

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  block-size: 100%;
  border-inline-end: 1px solid var(--ui-dashboard-sidebar-divider, var(--ui-dashboard-sidebar-default-divider, var(--ui-color-divider)));
  background: var(--ui-dashboard-sidebar-background, var(--ui-dashboard-sidebar-default-background, var(--ui-color-surface)));
}

.ui-dashboard-sidebar__header {
  padding: var(--ui-space-xl) var(--ui-space-lg) var(--ui-space-lg);
  overflow-wrap: anywhere;
}

.ui-dashboard-sidebar__top:has(+ .ui-dashboard-sidebar__content[data-has-header]) .ui-dashboard-sidebar__header {
  padding-block-end: 0;
}

.ui-dashboard-sidebar .ui-dashboard-sidebar__toggle {
  display: none;
}

.ui-dashboard-sidebar__navigation {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-block-size: 0;
}

.ui-dashboard-sidebar__navigation-header {
  flex: none;
  padding: var(--ui-space-md);
}

.ui-dashboard-sidebar__navigation-scroll {
  --ui-scroll-area-max-height: none;
  --ui-scroll-area-border: 0;
  --ui-scroll-area-radius: 0;
  --ui-scroll-area-background: transparent;
  --ui-scroll-area-overscroll: contain;
  flex: 1 1 auto;
  min-block-size: 0;
}

.ui-dashboard-sidebar__navigation-items {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2xl);
  padding: var(--ui-space-md);
}

.ui-dashboard-sidebar__content[data-has-header] .ui-dashboard-sidebar__navigation-items {
  padding-block-start: 0;
}

.ui-dashboard-sidebar__footer {
  padding: 0.875rem var(--ui-space-lg);
  border-block-start: 1px solid var(--ui-color-divider);
  overflow-wrap: anywhere;
}

.ui-dashboard-sidebar__slot,
.ui-dashboard-sidebar__slot-clip {
  display: contents;
}

.ui-dashboard-sidebar__compact-header {
  display: none;
}

@container ui-dashboard (inline-size > 42rem) {
  .ui-dashboard-sidebar > .ui-dashboard-sidebar__content,
  .ui-dashboard-sidebar__content > :deep(.ui-expandable-clip) {
    display: contents;
  }

  .ui-dashboard-sidebar__top--collapsible {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--ui-space-sm) var(--ui-space-md) 0;
  }

  .ui-dashboard-sidebar__top--collapsible .ui-dashboard-sidebar__header {
    flex: 1;
    min-inline-size: 0;
    padding: 0;
    overflow: clip;
  }

  .ui-dashboard-sidebar .ui-dashboard-sidebar__collapse {
    flex: none;
    margin-inline-start: auto;
  }

  .ui-dashboard-sidebar[data-collapsible] .ui-dashboard-sidebar__slot {
    display: grid;
    flex: none;
    grid-template-rows: 1fr;
    transition: grid-template-rows var(--ui-motion-standard) var(--ui-ease-out),
      opacity var(--ui-motion-standard) var(--ui-ease-out), visibility 0s;
  }

  .ui-dashboard-sidebar[data-collapsible] .ui-dashboard-sidebar__slot[data-folded] {
    grid-template-rows: 0fr;
    opacity: 0;
    visibility: hidden;
    transition-delay: 0s, 0s, var(--ui-motion-standard);
  }

  .ui-dashboard-sidebar[data-collapsible] .ui-dashboard-sidebar__slot-clip {
    display: block;
    min-block-size: 0;
    overflow: clip;
  }

  .ui-dashboard-sidebar[data-collapsible] .ui-dashboard-sidebar__compact-header > .ui-dashboard-sidebar__slot-clip {
    display: grid;
    justify-items: center;
  }

  .ui-dashboard-sidebar[data-collapsible] .ui-dashboard-sidebar__header:not([data-has-collapsed-header]) > .ui-dashboard-sidebar__slot {
    grid-template-rows: 1fr;
  }
}

@container ui-dashboard (inline-size <= 42rem) {
  .ui-dashboard-sidebar {
    --ui-dashboard-sidebar-narrow: 1;

    block-size: auto;
    border-inline-end: 0;
    border-block-end: 1px solid var(--ui-dashboard-sidebar-divider, var(--ui-dashboard-sidebar-default-divider, var(--ui-color-divider)));
  }

  .ui-dashboard-sidebar__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    padding: var(--ui-space-md) var(--ui-space-lg);
  }

  .ui-dashboard-sidebar__header {
    padding: 0;
  }

  .ui-dashboard-sidebar .ui-dashboard-sidebar__collapse { display: none; }

  .ui-dashboard-sidebar[data-layout-pending] > .ui-dashboard-sidebar__content {
    display: none;
  }

  .ui-dashboard-sidebar .ui-dashboard-sidebar__toggle {
    display: inline-flex;
    margin-inline-start: auto;
  }

  .ui-dashboard-sidebar__navigation {
    max-block-size: 55dvh;
  }

  .ui-dashboard-sidebar__navigation-header {
    padding-block-start: 0;
  }
}
</style>
