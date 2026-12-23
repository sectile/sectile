<script lang="ts">
import type { HostProviderProps } from '@sectile/vue/host-provider'
import type { ToastProviderProps } from '@sectile/vue/toast'
import type { ThemeDefinition } from '../../styles/theme.runtime'
import type { ToastPosition } from '../overlay/UIToastViewport.vue'
import type { ScreenOptions } from '../overlay/overlay-sheet'
import type { TemporalProviderProps } from '../temporal/temporal-provider'
import type { ConfirmOptions } from '../headless/confirm'
import type { IconOverrides } from '../shared/icons'
import type { OpusMessageOverrides } from '../shared/opus.messages'

export interface AppProviderToastOptions {
  provider?: Omit<ToastProviderProps, 'toasts' | 'initialToasts'>
  position?: ToastPosition
  label?: string
  expand?: boolean
}

export interface AppProviderConfirmOptions {
  acceptLabel?: string
  cancelLabel?: string
}

export interface AppProviderProps {
  host?: HostProviderProps
  theme?: ThemeDefinition
  /** App locale for dates, times and numbers. It does not change built-in text; pass `messages` for that. */
  locale?: string
  /** Built-in text in another language, such as `koMessages`, or individual replacements. English is the default and the fallback. */
  messages?: OpusMessageOverrides
  /** Replacements for the icons Opus draws itself, named by purpose such as `close` or `next`. An icon left out keeps its default. */
  icons?: IconOverrides
  /** Screen widths. `narrow`, 36rem by default, is the widest screen on which an overlay with `sheet` becomes a sheet. */
  screens?: ScreenOptions
  temporal?: TemporalProviderProps
  toast?: AppProviderToastOptions
  confirm?: AppProviderConfirmOptions
}
</script>

<script setup lang="ts">
import { HostProvider } from '@sectile/vue/host-provider'
import { ToastPortal, ToastProvider } from '@sectile/vue/toast'
import { computed, inject, provide } from 'vue'
import UIThemeProvider from './UIThemeProvider.vue'
import UIButton from '../button/UIButton.vue'
import { UIAlertDialog } from '../overlay/overlay-panel.composition'
import { UITemporalProvider } from '../temporal/temporal-provider'
import { UIToast } from '../overlay/toast.composition'
import UIToastViewport from '../overlay/UIToastViewport.vue'
import { provideScreens } from '../overlay/overlay-sheet'
import { iconOverrides } from '../shared/icons'
import { provideMessages, useMessages } from '../shared/opus.messages'
import { confirmMessages } from './providers.messages'
import UIConfirmProvider from '../headless/UIConfirmProvider.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<AppProviderProps>()
const configuredLocale = computed(() => props.locale?.trim() || undefined)
const messages = provideMessages(computed(() => props.messages), configuredLocale)
const confirmLabels = useMessages('confirm', confirmMessages, messages)
const enclosingIcons = inject(iconOverrides, undefined)
provide(iconOverrides, computed(() => enclosingIcons?.value || props.icons ? { ...enclosingIcons?.value, ...props.icons } : undefined))
provideScreens(() => props.screens)
const temporalOptions = computed(() => {
  const locale = configuredLocale.value
  const temporal = props.temporal
  if (locale === undefined || temporal?.formatting?.locale !== undefined) return temporal
  return { ...temporal, formatting: { ...temporal?.formatting, locale } }
})
defineSlots<{
  default?(): unknown
  confirm?(state: { open: boolean; request: Readonly<ConfirmOptions>; accept(): void; cancel(): void }): unknown
}>()
</script>

<template>
  <HostProvider v-bind="host">
    <UIThemeProvider v-bind="$attrs" :theme="theme">
      <UITemporalProvider v-bind="temporalOptions">
        <ToastProvider v-bind="toast?.provider" v-slot="{ toasts }">
          <UIConfirmProvider>
            <slot />
            <template #dialog="state">
              <slot name="confirm" v-bind="state">
                <UIAlertDialog :open="state.open" :title="state.request.title" :description="state.request.description"
                  v-bind="state.request.trigger === undefined ? {} : { restoreFocusTarget: state.request.trigger }"
                  @update:open="!$event && state.cancel()">
                  <template #actions>
                    <UIButton variant="outline" @click="state.cancel()">{{ confirm?.cancelLabel ?? confirmLabels.cancel }}</UIButton>
                    <UIButton @click="state.accept()">{{ confirm?.acceptLabel ?? confirmLabels.accept }}</UIButton>
                  </template>
                </UIAlertDialog>
              </slot>
            </template>
          </UIConfirmProvider>
          <ToastPortal v-if="toasts.length" defer>
            <UIToastViewport :position="toast?.position" :label="toast?.label" :expand="toast?.expand">
              <UIToast v-for="item in toasts" :key="item.id" :value="item.id" />
            </UIToastViewport>
          </ToastPortal>
        </ToastProvider>
      </UITemporalProvider>
    </UIThemeProvider>
  </HostProvider>
</template>
