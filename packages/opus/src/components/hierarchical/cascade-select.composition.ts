import {
  CascadeListColumn, CascadeListItem, CascadeListItemChevron, CascadeListItemIndicator, CascadeListRoot, CascadeListValue,
  type CascadeListColumnSlotProps, type CascadeListRootProps, type CascadeListRootSlotProps,
} from '@sectile/vue/cascade-list'
import {
  CascadeSelectClose, CascadeSelectColumn, CascadeSelectContent, CascadeSelectHandle, CascadeSelectItem, CascadeSelectItemChevron,
  CascadeSelectItemIndicator, CascadeSelectOverlay, CascadeSelectRoot, CascadeSelectValue, type CascadeSelectRootExpose, type CascadeSelectRootSlotProps,
} from '@sectile/vue/cascade-select'
import { provideFormControlReset } from '@sectile/vue/form-boundary'
import { HostPortal } from '@sectile/vue/host-provider'
import { defineComponent, h, mergeProps, shallowRef, useId, type Component } from 'vue'
import { omitComponentListeners } from '../../component.events'
import UIFieldClear from '../clear/UIFieldClear.vue'
import { useFieldClear } from '../clear/clearable'
import { provideRequiredMessage } from '../form/required-message'
import { controlEdgeIconProp, controlEdgeSlots, type ControlEdgeProps, type ControlEdgeSlots } from '../shared/control-edge'
import { controlFlag, definedProps, inputStateAttrs, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, fieldVariantProp, type ControlSize, type FieldVariant } from '../shared/control.style'
import { BranchIcon, SelectedIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'
import { hierarchicalMessages } from './hierarchical.messages'
import UICascadeSelectTrigger from './UICascadeSelectTrigger.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { provideOverlaySheet } from '../overlay/overlay-sheet'
import { overlaySheetParts } from '../overlay/overlay-sheet-parts'

const CascadePopup = withAnimatedOverlayPart(CascadeSelectContent, {
  sheet: overlaySheetParts(CascadeSelectOverlay, CascadeSelectHandle, CascadeSelectClose),
})

type CascadeNode = CascadeListRootProps['nodes'][number] & { readonly icon?: Component }
type CascadeOptions = { columnLabels?: readonly string[]; nodes: readonly CascadeNode[]; size?: ControlSize }
type ComposedCascade<Root, Options> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props' | '$slots' | '$emit'> & {
      $props: Omit<Props, 'asChild'> & Options
      $slots: ControlEdgeSlots
    }
    : Root
  : Root

function renderCascadeColumns(
  state: CascadeListRootSlotProps,
  textValue: (id: string) => string,
  labels: readonly string[] | undefined,
  nodes: readonly CascadeNode[],
  parts: { column: Component; item: Component; chevron: Component; indicator: Component },
) {
  const icons = new Map(nodes.map(({ id, icon }) => [id, icon]))
  return state.columns.map((_, depth) => h(parts.column, { key: depth, depth, label: labels?.[depth] }, {
    default: ({ items }: CascadeListColumnSlotProps) => items.map(id => h(parts.item, { key: id, value: id }, () => {
      const icon = icons.get(id)
      return [
        icons.has(id) && h(UIItemIcon, icon === undefined ? {} : { icon }),
        textValue(id),
        h(parts.chevron, null, () => h(BranchIcon, { 'aria-hidden': 'true' })),
        h(parts.indicator, null, () => h(SelectedIcon, { 'aria-hidden': 'true' })),
      ]
    })),
  }))
}

const idText = (id: string) => id
const listParts = { column: CascadeListColumn, item: CascadeListItem, chevron: CascadeListItemChevron, indicator: CascadeListItemIndicator }
const selectParts = { column: CascadeSelectColumn, item: CascadeSelectItem, chevron: CascadeSelectItemChevron, indicator: CascadeSelectItemIndicator }

function useCascadeRequired(attrs: Record<string, unknown>) {
  return useInputState({
    get required() { return controlFlag(attrs['required']) },
    get disabled() { return controlFlag(attrs['disabled']) },
    get readonly() { return controlFlag(attrs['readonly']) },
  })
}

/** The button is the control, so an ID, a name or a state that the author gives belongs to it and not to its frame. */
function splitButtonAttrs(attrs: Readonly<Record<string, unknown>>): readonly [Record<string, unknown>, Record<string, unknown>] {
  const button: Record<string, unknown> = {}, frame: Record<string, unknown> = {}
  for (const name in attrs) (name === 'id' || name.startsWith('aria-') ? button : frame)[name] = attrs[name]
  return [button, frame]
}

export const CascadeSelectComposition = defineComponent({
  name: 'UICascadeSelect',
  inheritAttrs: false,
  __sectileFormLabelMode: (props: Readonly<Record<string, unknown>>) => controlFlag(props['inline']) === true ? 'labelledby' : 'for',
  props: {
    inline: Boolean, size: controlSizeProp, variant: fieldVariantProp, unmountOnExit: Boolean, portal: { type: Boolean, default: true },
    sheet: { type: Boolean, default: undefined }, icon: controlEdgeIconProp, trailingIcon: controlEdgeIconProp,
  },
  setup(props, { attrs, expose, slots }) {
    const root = shallowRef<CascadeSelectRootExpose | null>(null)
    expose({ requestClose: (reason) => { root.value?.requestClose(reason) } } satisfies CascadeSelectRootExpose)
    const sheet = provideOverlaySheet({
      wanted: () => props.inline ? undefined : props.sheet,
      open: () => controlFlag(attrs['open']),
      defaultOpen: controlFlag(attrs['defaultOpen'] ?? attrs['default-open']),
    })
    const id = useId()
    const labelID = `${id}-label`
    const valueId = `${id}-value`
    const { required, editable } = useCascadeRequired(attrs)
    const clear = useFieldClear()
    if (clear?.reset) provideFormControlReset(clear.reset)
    const messages = useMessages('hierarchical', hierarchicalMessages)
    provideRequiredMessage(formMessages => formMessages.requiredChoice)
    return () => {
      const { columnLabels, 'column-labels': columnLabelsKebab, placeholder, ...rootAttrs } = attrs
      // The highlight model reaches the root unchanged.
      const bindings = {
        ...rootAttrs,
        asChild: false,
        required: required.value && editable.value,
      }
      const labels = (columnLabels ?? columnLabelsKebab) as CascadeOptions['columnLabels']
      const labelFor = (attrs['textValue'] ?? attrs['text-value'] ?? idText) as typeof idText
      const nodes = attrs['nodes'] as CascadeOptions['nodes']
      const sizeAttrs = controlRecipe({ size: props.size }).root

      if (props.inline) {
        const { open: _open, defaultOpen: _defaultOpen, 'default-open': _defaultOpenKebab, ...listBindings } =
          omitComponentListeners(bindings, 'onUpdate:open', 'onOpenChangeRequest', 'onAfterClose')
        return h(CascadeListRoot as Component, { ...listBindings, ...sizeAttrs }, {
          default: (state: CascadeListRootSlotProps) => [
            h(CascadeListValue, null, () => [
              h('span', state.valuePath.map(labelFor).join(' / ') || String(placeholder ?? messages.value.selectItem)),
              h(UIFieldClear),
            ]),
            ...renderCascadeColumns(state, labelFor, labels, nodes, listParts),
          ],
        })
      }

      const label = (attrs['aria-label'] ?? attrs['label']) as string | undefined
      const labelledBy = attrs['aria-labelledby'] ?? (label ? labelID : undefined)
      const [buttonAttrs, frameAttrs] = splitButtonAttrs(bindings)
      return h(CascadeSelectRoot as Component, mergeProps({ ...frameAttrs, ref: root, unmountOnExit: props.unmountOnExit }, sheet.bindings()), {
        default: sheet.slot((state: CascadeSelectRootSlotProps) => [
          h(UICascadeSelectTrigger, {
            size: props.size,
            icon: props.icon,
            trailingIcon: props.trailingIcon,
            ...definedProps({
              variant: props.variant,
              ...buttonAttrs,
              'aria-label': label,
              'aria-labelledby': labelledBy ? `${labelledBy} ${valueId}` : undefined,
              'aria-description': buttonAttrs['aria-description'] ?? (state.readonly && !state.disabled ? messages.value.readOnly : undefined),
            }),
            ...inputStateAttrs(state.disabled, state.readonly),
          }, {
            ...controlEdgeSlots(slots),
            default: () => [
              label && h('span', { id: labelID, hidden: true }, String(label)),
              h(CascadeSelectValue, { id: valueId, placeholder: (placeholder ?? messages.value.selectItem) as string }),
            ],
          }),
          h(HostPortal, props.portal ? null : { disabled: true },
            () => h(CascadePopup, { ...sizeAttrs }, () => renderCascadeColumns(state, labelFor, labels, nodes, selectParts))),
        ]),
      })
    }
  },
}) as unknown as ComposedCascade<typeof CascadeSelectRoot, CascadeOptions & ControlEdgeProps & {
  inline?: boolean; placeholder?: string; portal?: boolean
  /** The look of the field, which a list in place does not have. */
  variant?: FieldVariant
  /** Presents the popup as a sheet at the bottom of a narrow screen. The app provider sets that width. */
  sheet?: boolean
}>
