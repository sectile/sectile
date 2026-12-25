import { AccordionHeader, AccordionItem, AccordionRoot } from '@sectile/vue/accordion'
import { defineComponent, h, type Component, type PropType, type VNodeChild } from 'vue'
import UIAccordionContent from './UIAccordionContent.vue'
import UIAccordionTrigger from './UIAccordionTrigger.vue'

type Section = { value: string; label: string; description?: string; disabled?: boolean; icon?: Component }
type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6
type AccordionInstance = InstanceType<typeof AccordionRoot>
type ComposedAccordion = new () => Omit<AccordionInstance, '$props' | '$slots'> & {
  $props: Omit<AccordionInstance['$props'], 'items' | 'asChild'> & {
    items: readonly (string | Section)[]
    headingLevel?: HeadingLevel
    unmountOnExit?: boolean
  }
  $slots: { panel?(state: { item: Section }): VNodeChild }
}

export const UIAccordion = defineComponent({
  name: 'UIAccordion',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly (string | Section)[]>, required: true },
    headingLevel: { type: Number as PropType<HeadingLevel>, default: 3 },
    unmountOnExit: Boolean,
  },
  setup(props, { attrs, slots }) {
    return () => {
      const items = props.items.map((item): Section => typeof item === 'string' ? { value: item, label: item } : item)
      const { 'disabled-items': kebab, disabledItems = kebab, ...bindings } = attrs as Record<string, unknown> & { disabledItems?: readonly string[]; 'disabled-items'?: readonly string[] }
      return h(AccordionRoot as Component, {
        ...bindings, asChild: false, items: items.map(item => item.value),
        disabledItems: [...disabledItems ?? [], ...items.filter(item => item.disabled).map(item => item.value)],
      }, {
        default: () => items.map(item => h(AccordionItem, { key: item.value, value: item.value }, () => [
          h(AccordionHeader, { as: `h${props.headingLevel}` }, () => h(UIAccordionTrigger, { icon: item.icon }, () => item.label)),
          h(UIAccordionContent, { unmountOnExit: props.unmountOnExit }, () => slots['panel'] ? slots['panel']({ item }) : item.description),
        ])),
      })
    }
  },
}) as unknown as ComposedAccordion
