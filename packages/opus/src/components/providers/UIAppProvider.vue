<script lang="ts">
import type { HostProviderProps } from '@sectile/vue/host-provider'
import type { ToastProviderProps } from '@sectile/vue/toast'
import type { ThemeDefinition } from '../../styles/theme.runtime'
import type { ToastPosition } from '../overlay/UIToastViewport.vue'
import type { TemporalProviderProps } from '../temporal/temporal-provider'
import type { ConfirmOptions } from '../headless/confirm'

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
  /** App locale for default control labels and temporal formatting. Built-in control labels use Korean for ko locales and English otherwise, including when no locale is set. */
  locale?: string
  temporal?: TemporalProviderProps
  toast?: AppProviderToastOptions
  confirm?: AppProviderConfirmOptions
}
</script>

<script setup lang="ts">
import { HostProvider } from '@sectile/vue/host-provider'
import { ToastPortal, ToastProvider } from '@sectile/vue/toast'
import { computed } from 'vue'
import UIThemeProvider from './UIThemeProvider.vue'
import UIButton from '../button/UIButton.vue'
import { UIAlertDialog } from '../overlay/overlay-panel.composition'
import { UITemporalProvider } from '../temporal/temporal-provider'
import { UIToast } from '../overlay/toast.composition'
import UIToastViewport from '../overlay/UIToastViewport.vue'
import { provideLabelLocale, resolveLabelLanguage } from '../shared/control-labels'
import UIConfirmProvider from '../headless/UIConfirmProvider.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<AppProviderProps>()
const configuredLocale = computed(() => props.locale?.trim() || undefined)
const labelLocale = provideLabelLocale(configuredLocale)
const confirmDefaults = {
  ko: { accept: '확인', cancel: '취소' },
  en: { accept: 'Confirm', cancel: 'Cancel' },
}
const confirmLabels = computed(() => confirmDefaults[resolveLabelLanguage(labelLocale.value)])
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
