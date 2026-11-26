<script lang="ts">
import type { HostProviderProps } from "@sectile/vue/host-provider";
import type { ToastProviderProps } from "@sectile/vue/toast";
import type { ThemeDefinition } from "../style/theme";
import type { ToastPosition } from "./catalog/UIToastViewport.vue";
import type { TemporalProviderProps } from "./catalog/temporal";
import type { ConfirmOptions } from "./headless/confirm";

export interface AppProviderToastOptions {
  provider?: Omit<ToastProviderProps, "toasts" | "initialToasts">;
  position?: ToastPosition;
  label?: string;
  expand?: boolean;
}

export interface AppProviderConfirmOptions {
  acceptLabel?: string;
  cancelLabel?: string;
}

export interface AppProviderProps {
  host?: HostProviderProps;
  theme?: ThemeDefinition;
  temporal?: TemporalProviderProps;
  toast?: AppProviderToastOptions;
  confirm?: AppProviderConfirmOptions;
}
</script>

<script setup lang="ts">
import { HostProvider } from "@sectile/vue/host-provider";
import { ToastPortal, ToastProvider } from "@sectile/vue/toast";
import UIThemeProvider from "../style/UIThemeProvider.vue";
import UIButton from "./button/UIButton.vue";
import { UIAlertDialog } from "./catalog/panel-composition";
import { UITemporalProvider } from "./catalog/temporal";
import { UIToast } from "./catalog/toast-composition";
import UIToastViewport from "./catalog/UIToastViewport.vue";
import UIConfirmProvider from "./headless/UIConfirmProvider.vue";

defineOptions({ inheritAttrs: false });
defineProps<AppProviderProps>();
defineSlots<{
  default?(): unknown;
  confirm?(state: { open: boolean; request: Readonly<ConfirmOptions>; accept(): void; cancel(): void }): unknown;
}>();
</script>

<template>
  <HostProvider v-bind="host">
    <UIThemeProvider v-bind="$attrs" :theme="theme">
      <UITemporalProvider v-bind="temporal">
        <ToastProvider v-bind="toast?.provider" v-slot="{ toasts }">
          <UIConfirmProvider>
            <slot />
            <template #dialog="state">
              <slot name="confirm" v-bind="state">
                <UIAlertDialog :open="state.open" :title="state.request.title" :description="state.request.description"
                  :restore-focus-target="state.request.trigger" @update:open="!$event && state.cancel()">
                  <template #actions>
                    <UIButton variant="outline" @click="state.cancel()">{{ confirm?.cancelLabel ?? "Cancel" }}</UIButton>
                    <UIButton @click="state.accept()">{{ confirm?.acceptLabel ?? "Confirm" }}</UIButton>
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
