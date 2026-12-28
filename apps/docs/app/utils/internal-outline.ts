import { defineComponent, h, type PropType } from 'vue'

export interface InternalOutlineHeading {
  id: string
  text: string
  level: number
}

export function useInternalOutline() {
  return useState<{ path: string; headings: InternalOutlineHeading[] }>('internal-outline')
}

export const InternalOutlineLinks = defineComponent({
  props: {
    headings: { type: Array as PropType<readonly InternalOutlineHeading[]>, required: true },
    activeID: String,
    nearness: Map as PropType<ReadonlyMap<string, number>>,
  },
  emits: { select: (_event: MouseEvent, _id: string) => true },
  setup(props, { emit }) {
    return () => h('ul', { 'data-internal-outline-links': '' }, props.headings.map((heading, index) =>
      h('li', { key: heading.id, style: { '--outline-depth': heading.level - 2, '--outline-index': index, '--outline-near': props.nearness?.get(heading.id) } }, [
        h('a', {
          href: `#${heading.id}`,
          'aria-current': props.activeID === heading.id ? 'location' : undefined,
          onClick: (event: MouseEvent) => emit('select', event, heading.id),
        }, [h('span', heading.text)]),
      ]),
    ))
  },
})
