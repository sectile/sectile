import type { PropType } from 'vue'
import { attributeVariants, defineRecipe } from './recipe-variants'
import { fieldLayoutClasses, roleAttributes } from '../../styles/style-roles'

const sizes = ['xs', 'sm', 'md', 'lg', 'xl'] as const
export type ControlSize = (typeof sizes)[number]
export type WithControlSize<Control> = Control extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props'> & { $props: Omit<Props, 'size'> & { size?: ControlSize } }
    : Control
  : Control
export type WithVariant<Control, Variant extends string> = Control extends new () => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, '$props'> & { $props: Props & { variant?: Variant } }
    : Control
  : Control
export const controlSizeProp = String as PropType<ControlSize>
const variants = ['outline', 'soft'] as const
/** How the frame of a field looks: with a line, or filled and without one. */
export type FieldVariant = (typeof variants)[number]
export const fieldVariantProp = String as PropType<FieldVariant>
const controlSize = attributeVariants('root', ['data-opus-control-size'], sizes)
const fieldSize = attributeVariants('root', ['data-opus-control-size', 'data-size'], sizes)
const fieldAppearance = attributeVariants('root', ['data-variant'], variants)

export const controlRecipe = defineRecipe({
  slots: { root: {} }, variants: { size: controlSize }, defaults: { size: 'md' },
})

export const inputStateRecipe = defineRecipe({
  slots: { root: {} },
  variants: { interaction: attributeVariants('root', ['data-opus-input-state'], ['disabled', 'readonly']) },
})

export const buttonRecipe = defineRecipe({
  slots: {
    root: roleAttributes('button', 'root'),
    content: roleAttributes('button', 'content'),
    icon: roleAttributes('button', 'icon'),
    spinner: roleAttributes('button', 'spinner'),
  },
  variants: {
    size: fieldSize,
    appearance: attributeVariants('root', ['data-variant'], ['solid', 'soft', 'outline', 'ghost']),
    tone: attributeVariants('root', ['data-tone'], ['accent', 'neutral', 'success', 'warning', 'danger']),
    shape: attributeVariants('root', ['data-opus-control-shape'], ['square']),
    layout: attributeVariants('root', ['data-opus-button-layout'], ['navigation', 'inline', 'neutral-icon', 'field-action', 'sidebar-toggle', 'status-bar', 'surface', 'spread']),
    width: { block: { root: { 'data-block': 'true' } } },
    /** The ends that an icon stands at. */
    edges: attributeVariants('root', ['data-opus-edges'], ['start', 'end', 'both']),
    activity: { loading: { root: { 'data-loading': 'true' } } },
    interaction: { disabled: { root: { 'data-disabled': 'true' } } },
  },
  defaults: { size: 'md', appearance: 'solid' },
})

export const fieldRecipe = defineRecipe({
  slots: { root: roleAttributes('field', 'root') },
  variants: {
    size: fieldSize,
    appearance: fieldAppearance,
    clear: { enabled: { root: { 'data-clearable': 'true' } } },
    layout: {
      input: { root: { class: fieldLayoutClasses.input } },
      inset: { root: { class: fieldLayoutClasses.inset } },
      popup: { root: { class: fieldLayoutClasses.popup } },
      tags: { root: { class: fieldLayoutClasses.tags } },
    },
  },
  defaults: { size: 'md', appearance: 'outline' },
})

/** A field whose frame is a part of its own, such as the cells of a code or the row of a number and its buttons. */
export const fieldFrameRecipe = defineRecipe({
  slots: { root: {} },
  variants: { size: controlSize, appearance: fieldAppearance },
  defaults: { size: 'md', appearance: 'outline' },
})

const sliderVariants = ['plain', 'outline'] as const
/** How a slider looks: a rail as high as the control, or a thin one in the frame of a field. */
export type SliderVariant = (typeof sliderVariants)[number]
export const sliderVariantProp = String as PropType<SliderVariant>
export const sliderRecipe = defineRecipe({
  slots: { root: {} },
  variants: { size: controlSize, appearance: attributeVariants('root', ['data-variant'], sliderVariants) },
  defaults: { size: 'md', appearance: 'plain' },
})

export const choiceRecipe = defineRecipe({
  slots: { root: { class: 'opus-choice' }, mark: { class: 'opus-choice__mark' } },
  variants: {
    size: controlSize,
    appearance: attributeVariants('root', ['data-variant'], ['plain', 'outline', 'card']),
    control: {
      checkbox: { root: { class: 'opus-checkbox' } },
      switch: { root: { class: 'opus-switch' } },
    },
  },
  defaults: { size: 'md' },
})
