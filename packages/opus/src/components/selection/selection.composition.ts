import { SelectedIcon } from '../shared/icons'
import { CheckboxGroupItem, CheckboxGroupRoot } from '@sectile/vue/checkbox-group'
import { inheritFormComponentMetadata } from '@sectile/vue/form-boundary'
import { ListboxItem, ListboxItemIndicator, ListboxItemText, ListboxRoot } from '@sectile/vue/listbox'
import { ToggleGroupItem, ToggleGroupRoot, type ToggleGroupRootSlotProps } from '@sectile/vue/toggle-group'
import { defineComponent, h, type Component, type PropType, type VNode } from 'vue'
import { controlFlag, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
import { provideRequiredMessage } from '../form/required-message'
import type { SelectionOption } from './selection-options'
import { renderSegmentLabel, UISelectionThumb } from './selection-thumb'
import UICheckboxGroupIndicator from './UICheckboxGroupIndicator.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'

type Option = Pick<SelectionOption, 'value' | 'label' | 'icon' | 'disabled'>
type SelectionRoot = typeof CheckboxGroupRoot | typeof ListboxRoot | typeof ToggleGroupRoot
type WithOptions<Root extends SelectionRoot> = new () => Omit<InstanceType<Root>, '$props' | '$slots'> & {
  $props: Omit<InstanceType<Root>['$props'], 'items' | 'disabledItems' | 'asChild'> & {
    options: readonly Option[]
    label?: string
    size?: ControlSize
  } & (Root extends typeof ListboxRoot ? { indicatorIcon?: Component } : object)
}

function withOptions<Root extends SelectionRoot>(
  root: Root,
  renderItem: (option: Option, indicatorIcon?: Component) => VNode,
): WithOptions<Root> {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(root),
    props: {
      options: { type: Array as PropType<readonly Option[]>, required: true },
      label: String,
      size: controlSizeProp,
      indicatorIcon: [Object, Function] as PropType<Component>,
    },
    setup(props, { attrs }) {
      const group = root === CheckboxGroupRoot || root === ToggleGroupRoot
      // Pressed toggles are command state; only a checkbox group submits its values.
      const submits = root === CheckboxGroupRoot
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
      if (root === ListboxRoot) provideRequiredMessage(messages =>
        (attrs['selectionMode'] ?? attrs['selection-mode']) === 'multiple' ? messages.requiredSelection : messages.requiredChoice)
      return () => {
        const options = props.options
        const items = options.map(option => option.value)
        // The root's highlight event reaches the author unchanged.
        const bindings: Record<string, unknown> = {
          ...attrs,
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
            return [
              visibleOptions.map(option => renderItem(option, props.indicatorIcon)),
              hasThumb && h(UISelectionThumb, {
                items: visibleOptions, ...(slot.value[0] === undefined ? {} : { value: slot.value[0] }),
              }),
            ]
          },
        }

        if (root !== CheckboxGroupRoot) {
          // `options[].disabled` is the only way to disable a choice.
          delete bindings['disabled-items']
          bindings['disabledItems'] = options.filter(option => option.disabled).map(option => option.value)
        }
        if (root === ListboxRoot && !attrs['textValue'] && !attrs['text-value']) {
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
    ...(option.disabled === undefined ? {} : { disabled: option.disabled }), 'data-opus-segment': option.value,
  },
    () => renderSegmentLabel(option)))

export const ListboxComposition = withOptions(ListboxRoot, ({ value, label, disabled, icon }, indicatorIcon = SelectedIcon) =>
  h(ListboxItem, { key: value, value, ...(disabled === undefined ? {} : { disabled }) }, () => [
    icon && h(UIItemIcon, { icon }),
    h(ListboxItemText, null, () => label),
    h(ListboxItemIndicator, { forcePresent: true }, () => h(indicatorIcon, { 'aria-hidden': 'true' })),
  ]))
