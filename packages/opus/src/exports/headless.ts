export { default as CopyToClipboard } from '../components/headless/UICopyToClipboard.vue'
export { default as InView } from '../components/headless/UIInView.vue'
export { default as ConfirmProvider } from '../components/providers/UIConfirmProvider.vue'
export { createUIConfirmAction as createConfirmAction, useConfirm, type ConfirmActionOptions, type ConfirmOptions } from '../components/headless/confirm'
export { default as AsyncAction } from '../components/headless/UIAsyncAction.vue'
export { startAsyncWork, type AsyncWorkContext as AsyncActionContext, type AsyncRun, type AsyncWork, type AsyncWorkOutcome, type StartAsyncWorkOptions } from '@sectile/vue/data-source'
export { useAsyncAction, type AsyncActionOutcome, type AsyncActionState,
  type AsyncActionStatusChange } from '../components/headless/async-action.controller'
export { useActionBinding, type ActionBinding, type ActionSource } from '../components/headless/action-binding'
export { useShortcuts, type Shortcuts, type ShortcutOptions, type ShortcutsOptions } from '../components/headless/keyboard-shortcuts'
export { createDOMActionSource } from '../components/headless/action-source'
export { defineDataSource, useDataSource, usePagedSource, type ContentState, type DataController, type DataSnapshot, type DataSource, type DataSourceOptions, type DataValue,
  type PagedQuery, type PagedResult, type PagedSource, type PagedSourceController, type PagedSourceOptions, type PagedSourcePagination } from '@sectile/vue/data-source'
export { default as Fullscreen } from '../components/headless/UIFullscreen.vue'
export { default as MediaGesture } from '../components/headless/UIMediaGesture.vue'
export { useFullscreen, type UseFullscreenOptions as FullscreenOptions,
  type FullscreenSnapshot, type FullscreenErrorCode } from '@sectile/vue/fullscreen'
export { useMediaGesture, type UseMediaGestureOptions as MediaGestureOptions,
  type MediaGestureInput, type MediaGestureEnd,
  type MediaPointerAdmission } from '@sectile/vue/media-gesture'
export type { CopyToClipboardStatusChange, FullscreenActiveChange } from '../components/headless/host-transition.contracts'
