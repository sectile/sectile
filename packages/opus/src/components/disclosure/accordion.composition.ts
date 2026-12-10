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
      const items = props.items.map(item => typeof item === 'string' ? { value: item, label: item } : item)
      return h(AccordionRoot as Component, { ...attrs, asChild: false, items: items.map(item => item.value) }, {
        default: () => items.map(item => h(AccordionItem, {
          key: item.value, value: item.value, ...(item.disabled === undefined ? {} : { disabled: item.disabled }),
        }, () => [
          h(AccordionHeader, { as: `h${props.headingLevel}` }, () => h(UIAccordionTrigger, { icon: item.icon }, () => item.label)),
          h(UIAccordionContent, { unmountOnExit: props.unmountOnExit }, () => slots['panel'] ? slots['panel']({ item }) : item.description),
        ])),
      })
    }
  },
}) as unknown as ComposedAccordion
