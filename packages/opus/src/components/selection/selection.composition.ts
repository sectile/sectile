import { SelectedIcon } from '../shared/icons'
import { CheckboxGroupItem, CheckboxGroupRoot } from '@sectile/vue/checkbox-group'
import { inheritFormComponentMetadata } from '@sectile/vue/form-boundary'
import { ListboxItem, ListboxItemIndicator, ListboxItemText, ListboxRoot, type ListboxItemSlotProps, type ListboxSelectionMode } from '@sectile/vue/listbox'
import { ToggleGroupItem, ToggleGroupRoot, type ToggleGroupRootSlotProps, type ToggleGroupSelectionMode } from '@sectile/vue/toggle-group'
import { defineComponent, h, mergeProps, type Component, type PropType, type VNode, type VNodeChild } from 'vue'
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
type OptionsProps<Instance extends { $props: object }, Item extends Option = Option> =
  Omit<Instance['$props'], 'items' | 'disabledItems' | 'asChild'> & {
    options: readonly Item[]
    label?: string
    size?: ControlSize
  }
type OptionsInstance<Instance extends { $props: object }> = Omit<Instance, '$props' | '$slots'> & { $props: OptionsProps<Instance> }
type CheckboxGroupWithOptions = new () => OptionsInstance<InstanceType<typeof CheckboxGroupRoot>>
// The selection mode decides the type of the value: one value or null, or a list.
type ToggleGroupInstance<Mode extends ToggleGroupSelectionMode> = InstanceType<typeof ToggleGroupRoot<Mode>>
type ToggleGroupWithOptions = new <Mode extends ToggleGroupSelectionMode = 'single'>(props: OptionsProps<ToggleGroupInstance<Mode>>) =>
  OptionsInstance<ToggleGroupInstance<Mode>>

/** What the `option` slot of a listbox receives. */
export interface ListboxOptionSlotProps<Item extends Option = Option> {
  option: Item
  selected: boolean
  disabled: boolean
}
type ListboxInstance<Mode extends ListboxSelectionMode> = InstanceType<typeof ListboxRoot<Mode>>
type ListboxProps<Item extends Option, Mode extends ListboxSelectionMode> = OptionsProps<ListboxInstance<Mode>, Item> & { indicatorIcon?: Component }
/** The type of the given options reaches the slot, with the fields an application added. */
type ListboxWithOptions = new <Item extends Option = Option, Mode extends ListboxSelectionMode = 'single'>(props: ListboxProps<Item, Mode>) => Omit<ListboxInstance<Mode>, '$props' | '$slots'> & {
  $props: ListboxProps<Item, Mode>
  $slots: {
    /** The content of an option, in place of its icon and label. The indicator stays. */
    option?: (state: ListboxOptionSlotProps<Item>) => VNodeChild
  }
}

interface ItemParts {
  indicatorIcon?: Component | undefined
  content?: ((state: ListboxOptionSlotProps) => VNodeChild) | undefined
}

function withOptions(root: SelectionRoot, renderItem: (option: Option, parts: ItemParts) => VNode): Component {
  return defineComponent({
    inheritAttrs: false,
    ...inheritFormComponentMetadata(root),
    props: {
      options: { type: Array as PropType<readonly Option[]>, required: true },
      label: String,
      size: controlSizeProp,
      indicatorIcon: [Object, Function] as PropType<Component>,
    },
    setup(props, { attrs, slots }) {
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
        multiple: true,
        focus: 'button:not(:disabled), [tabindex="0"]',
      }) : undefined
      const choosesMany = () => (attrs['selectionMode'] ?? attrs['selection-mode']) === 'multiple'
      if (root === ListboxRoot) provideRequiredMessage(messages => choosesMany() ? messages.requiredSelection : messages.requiredChoice)
      return () => {
        const options = props.options
        const items = options.map(option => option.value)
        // The highlight model reaches the root unchanged.
        const bindings: Record<string, unknown> = {
          ...attrs,
          ...controlRecipe({ size: props.size }).root,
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
        const hasThumb = root === ToggleGroupRoot && !choosesMany()
        const content = {
          default: ({ value }: ToggleGroupRootSlotProps<'single'>) => {
            return [
              visibleOptions.map(option => renderItem(option, { indicatorIcon: props.indicatorIcon, content: slots['option'] })),
              hasThumb && h(UISelectionThumb, { items: visibleOptions, value }),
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
        if (root === ToggleGroupRoot) return h(root as Component, mergeProps({ class: 'opus-segmented' }, visual), content)
        if (!renderForm) return h(root as Component, { ...bindings, required: state.required.value && state.editable.value }, content)
        return renderForm(metadata => h(root as Component, mergeProps(visual, metadata), content))
      }
    },
  })
}

export const CheckboxGroupComposition = withOptions(CheckboxGroupRoot, ({ value, label, disabled, icon }) =>
  h(CheckboxGroupItem, { key: value, value, ...(disabled === undefined ? {} : { disabled }) }, () => [h(UICheckboxGroupIndicator), icon && h(UIItemIcon, { icon }), label])) as unknown as CheckboxGroupWithOptions

export const ToggleGroupComposition = withOptions(ToggleGroupRoot, option =>
  h(ToggleGroupItem, { key: option.value, value: option.value, 'data-opus-segment': option.value }, () => renderSegmentLabel(option))) as unknown as ToggleGroupWithOptions

export const ListboxComposition = withOptions(ListboxRoot, (option, { indicatorIcon = SelectedIcon, content }) => {
  const { value, label, icon } = option
  return h(ListboxItem, { key: value, value }, {
    default: (item: ListboxItemSlotProps) => [
      content ? content({ option, selected: item.selected, disabled: item.disabled }) : [icon && h(UIItemIcon, { icon }), h(ListboxItemText, null, () => label)],
      h(ListboxItemIndicator, { forcePresent: true }, () => h(indicatorIcon, { 'aria-hidden': 'true' })),
    ],
  })
}) as unknown as ListboxWithOptions
