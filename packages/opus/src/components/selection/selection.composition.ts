import { Check } from '@lucide/vue'
import { CheckboxGroupItem, CheckboxGroupRoot } from '@sectile/vue/checkbox-group'
import { ListboxItem, ListboxItemIndicator, ListboxItemText, ListboxRoot } from '@sectile/vue/listbox'
import { ToggleGroupItem, ToggleGroupRoot, type ToggleGroupRootSlotProps } from '@sectile/vue/toggle-group'
import { defineComponent, h, type Component, type PropType, type VNode } from 'vue'
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from '../../component.events'
import type { TransitionHandler } from '../../component-transitions'
import { controlFlag, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
import { createHighlightTransition, type HighlightTransitions, type SelectionOption } from './selection-options'
import { renderSegmentLabel, UISelectionThumb } from './selection-thumb'
import UICheckboxGroupIndicator from './UICheckboxGroupIndicator.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'

type Option = Pick<SelectionOption, 'value' | 'label' | 'icon' | 'disabled'>
type SelectionRoot = typeof CheckboxGroupRoot | typeof ListboxRoot | typeof ToggleGroupRoot
type SelectionEvents<Root extends SelectionRoot> = Root extends typeof ListboxRoot
  ? { 'activate': [context: ValueEventContext<string>] }
  : {}
type WithOptions<Root extends SelectionRoot> = new () => Omit<InstanceType<Root>, '$props' | '$slots' | '$emit'> & {
  $props: ReplaceEventListeners<InstanceType<Root>['$props'], 'items' | 'asChild' | 'onHighlight' | 'onActivate', SelectionEvents<Root>> & {
    items?: readonly string[]
    options?: readonly Option[]
    label?: string
    size?: ControlSize
  } & (Root extends typeof ListboxRoot ? { indicatorIcon?: Component } : object)
    & (Root extends typeof CheckboxGroupRoot ? object : { transition?: TransitionHandler<HighlightTransitions> })
}

function withOptions<Root extends SelectionRoot>(
  root: Root,
  renderItem: (option: Option, indicatorIcon?: Component) => VNode,
): WithOptions<Root> {
  const metadata = root as Root & { __sectileFormLabelMode?: 'for' | 'labelledby' }
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: metadata.__sectileFormLabelMode,
    props: {
      options: Array as PropType<readonly Option[]>,
      label: String,
      size: controlSizeProp,
      indicatorIcon: [Object, Function] as PropType<Component>,
      transition: Function as PropType<TransitionHandler<HighlightTransitions>>,
    },
    setup(props, { attrs }) {
      const group = root === CheckboxGroupRoot || root === ToggleGroupRoot
      // Pressed toggles are command state; only a checkbox group submits its values.
      const submits = root === CheckboxGroupRoot
      const highlight = root !== CheckboxGroupRoot ? createHighlightTransition(() => props.transition) : undefined
      const forward = forwardComponentEvents({
        ...(root === ListboxRoot && { onActivate: ['onActivate', valueEvent<string>] as const }),
      })
      const formProps = {
        get name() { return attrs['name'] as string | undefined },
        get form() { return attrs['form'] as string | undefined },
        get required() { return controlFlag(attrs['required']) },
        get disabled() { return controlFlag(attrs['disabled']) },
        get readonly() { return controlFlag(attrs['readonly']) },
      }
      const state = useInputState(formProps)
      const renderForm = submits ? useCompositeValueForm(formProps, {
        values: () => (attrs['modelValue'] as readonly string[] | undefined) ?? [],
        focus: 'button:not(:disabled), [tabindex="0"]',
      }) : undefined
      return () => {
        const suppliedItems = attrs['items'] as readonly string[] | undefined
        const options = props.options ?? suppliedItems?.map(value => ({ value, label: value })) ?? []
        const items = props.options?.map(option => option.value) ?? suppliedItems ?? []
        const bindings: Record<string, unknown> = {
          ...forward(highlight ? omitComponentListeners(attrs, 'onHighlight') : attrs),
          ...(highlight && { onHighlight: highlight.change }),
          ...(props.size && controlRecipe({ size: props.size }).root),
          items,
          asChild: false,
        }
        if (props.label !== undefined) bindings[group ? 'label' : 'aria-label'] = props.label
        const labels = new Map(options.map(option => [option.value, option]))
        const rendered = (attrs['renderedItems'] ?? attrs['rendered-items']) as readonly string[] | undefined
        const visibleOptions = (rendered ?? items).flatMap(value => {
          const option = labels.get(value)
          return option ? [option] : []
        })
        const hasThumb = root === ToggleGroupRoot && !controlFlag(attrs['multiple'])
        const content = {
          default: (slot: ToggleGroupRootSlotProps) => {
            highlight?.remember(slot.highlightedValue)
            return [
              visibleOptions.map(option => renderItem(option, props.indicatorIcon)),
              hasThumb && h(UISelectionThumb, {
                items: visibleOptions, ...(slot.value[0] === undefined ? {} : { value: slot.value[0] }),
              }),
            ]
          },
        }

        if (props.options && root !== CheckboxGroupRoot) {
          const disabled = (attrs['disabledItems'] ?? attrs['disabled-items']) as readonly string[] | undefined
          const disabledOptions = props.options.filter(option => option.disabled).map(option => option.value)
          delete bindings['disabled-items']
          Object.assign(bindings, {
            disabledItems: [...new Set([...(disabled ?? []), ...disabledOptions])],
          })
        }
        if (props.options && root === ListboxRoot && !attrs['textValue'] && !attrs['text-value']) {
          Object.assign(bindings, { textValue: (value: string) => labels.get(value)?.label ?? value })
        }

        const { name: _name, form: _form, required: _required, ...visual } = bindings
        if (root === ToggleGroupRoot) return h(root as Component, visual, content)
        if (!renderForm) return h(root as Component, { ...bindings, required: state.required.value && state.editable.value }, content)
        return renderForm(metadata => h(root as Component, { ...metadata, ...visual, disabled: metadata['disabled'], readonly: metadata['readonly'] }, content))
      }
    },
  }) as unknown as WithOptions<Root>
}

export const CheckboxGroupComposition = withOptions(CheckboxGroupRoot, ({ value, label, disabled, icon }) =>
  h(CheckboxGroupItem, { key: value, value, ...(disabled === undefined ? {} : { disabled }) }, () => [h(UICheckboxGroupIndicator), icon && h(UIItemIcon, { icon }), label]))

export const ToggleGroupComposition = withOptions(ToggleGroupRoot, option =>
  h(ToggleGroupItem, {
    key: option.value, value: option.value,
    ...(option.disabled === undefined ? {} : { disabled: option.disabled }), 'data-ui-segment': option.value,
  },
    () => renderSegmentLabel(option)))

export const ListboxComposition = withOptions(ListboxRoot, ({ value, label, disabled, icon }, indicatorIcon = Check) =>
  h(ListboxItem, { key: value, value, ...(disabled === undefined ? {} : { disabled }) }, () => [
    icon && h(UIItemIcon, { icon }),
    h(ListboxItemText, null, () => label),
    h(ListboxItemIndicator, { forcePresent: true }, () => h(indicatorIcon, { 'aria-hidden': 'true' })),
  ]))
