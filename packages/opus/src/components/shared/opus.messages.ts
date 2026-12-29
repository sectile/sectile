import { computed, inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { AsyncContentMessages } from '../async-content/async-content.messages'
import type { ButtonMessages } from '../button/button.messages'
import type { CanvasMessages } from '../canvas/canvas.messages'
import type { ChartMessages } from '../chart/chart.messages'
import type { ClearMessages } from '../clear/clear.messages'
import type { CollectionMessages } from '../collection/collection.messages'
import type { ColorPickerMessages } from '../color-picker/color-picker.messages'
import type { DashboardMessages } from '../dashboard/dashboard.messages'
import type { FileMessages } from '../file/file.messages'
import type { FormMessages } from '../form/form.messages'
import type { HierarchicalMessages } from '../hierarchical/hierarchical.messages'
import type { LightboxMessages } from '../lightbox/lightbox.messages'
import type { MenuMessages } from '../menu/menu.messages'
import type { NavigationMessages } from '../navigation/navigation.messages'
import type { OverlayPanelMessages } from '../overlay/overlay.messages'
import type { ToastMessages } from '../overlay/toast.messages'
import type { ProgressMessages } from '../progress/progress.messages'
import type { ConfirmMessages } from '../providers/providers.messages'
import type { SelectMessages } from '../select/select.messages'
import type { SelectionMessages } from '../selection/selection.messages'
import type { TabularMessages } from '../tabular/tabular.messages'
import type { TagsInputMessages } from '../tags-input/tags-input.messages'
import type { TemporalMessages } from '../temporal/temporal.messages'
import type { TextInputMessages } from '../text-input/text-input.messages'

/**
 * Built-in text by component area. Each area keeps its English defaults next to its components, so a bundle
 * carries only the text of the components it uses; a locale such as `koMessages` supplies every area (D8).
 */
export interface OpusMessages {
  readonly asyncContent: AsyncContentMessages
  readonly button: ButtonMessages
  readonly canvas: CanvasMessages
  readonly chart: ChartMessages
  readonly clear: ClearMessages
  readonly collection: CollectionMessages
  readonly colorPicker: ColorPickerMessages
  readonly confirm: ConfirmMessages
  readonly dashboard: DashboardMessages
  readonly file: FileMessages
  readonly form: FormMessages
  readonly hierarchical: HierarchicalMessages
  readonly lightbox: LightboxMessages
  readonly menu: MenuMessages
  readonly navigation: NavigationMessages
  readonly overlay: OverlayPanelMessages
  readonly progress: ProgressMessages
  readonly select: SelectMessages
  readonly selection: SelectionMessages
  readonly tabular: TabularMessages
  readonly tagsInput: TagsInputMessages
  readonly temporal: TemporalMessages
  readonly textInput: TextInputMessages
  readonly toast: ToastMessages
}

/** Text that replaces the built-in English text, area by area and message by message. */
export type OpusMessageOverrides = { readonly [Area in keyof OpusMessages]?: Partial<OpusMessages[Area]> }

const messagesKey: InjectionKey<Readonly<Ref<OpusMessageOverrides | undefined>>> = Symbol('OpusMessages')
const localeKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('OpusLocale')

/** Formats numbers and other locale-sensitive values when no locale is provided. */
export const defaultLocale = 'en-US'

/**
 * Provides messages and a locale to descendants; each falls back to the nearest ancestor's, area by area.
 * Returns the effective messages, because the providing component itself cannot inject what it provides.
 */
export function provideMessages(
  messages: Readonly<Ref<OpusMessageOverrides | undefined>>,
  locale: Readonly<Ref<string | undefined>>,
): Readonly<Ref<OpusMessageOverrides | undefined>> {
  const inheritedMessages = inject(messagesKey, undefined)
  const inheritedLocale = inject(localeKey, undefined)
  const effectiveMessages = computed(() => mergeMessages(inheritedMessages?.value, messages.value))
  provide(messagesKey, effectiveMessages)
  provide(localeKey, computed(() => locale.value ?? inheritedLocale?.value))
  return effectiveMessages
}

function mergeMessages(inherited: OpusMessageOverrides | undefined, own: OpusMessageOverrides | undefined): OpusMessageOverrides | undefined {
  if (inherited === undefined || own === undefined) return own ?? inherited
  const merged: Record<string, object | undefined> = { ...inherited }
  for (const [area, messages] of Object.entries(own)) {
    const base = merged[area]
    merged[area] = base === undefined || messages === undefined ? messages ?? base : { ...base, ...messages }
  }
  return merged as OpusMessageOverrides
}

/**
 * The messages of one area: provided text over the area's English defaults. A component that reads one part of an area
 * passes the defaults of that part, so its bundle leaves out the others.
 */
export function useMessages<Area extends keyof OpusMessages, Messages extends Partial<OpusMessages[Area]> = OpusMessages[Area]>(
  area: Area,
  defaults: Messages,
  provided: Readonly<Ref<OpusMessageOverrides | undefined>> | undefined = inject(messagesKey, undefined),
): ComputedRef<Messages> {
  return computed(() => {
    const own = provided?.value?.[area]
    return own === undefined ? defaults : { ...defaults, ...own }
  })
}

/** Reads one message of an area during setup; for parts that take their default label as an argument. */
export type MessageReader = () => Readonly<Ref<string>>

export function messageText<Area extends keyof OpusMessages, Messages extends Partial<OpusMessages[Area]>>(
  area: Area,
  defaults: Messages,
  key: { [Key in keyof Messages]: Messages[Key] extends string ? Key : never }[keyof Messages],
): MessageReader {
  return () => {
    const messages = useMessages(area, defaults)
    return computed(() => messages.value[key] as string)
  }
}

/** The provided locale, or `defaultLocale`, for number and list formatting. */
export function useLocale(): ComputedRef<string> {
  const locale = inject(localeKey, undefined)
  return computed(() => locale?.value ?? defaultLocale)
}
