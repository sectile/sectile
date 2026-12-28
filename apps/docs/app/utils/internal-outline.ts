import { computed, defineComponent, h, type PropType } from 'vue'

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
    // The names of the sections stand out only where the list has names below them.
    const nested = computed(() => props.headings.some(({ level }) => level > 2))
    // The server fills only the list, so a mark belongs on a row.
    return () => h('ul', { 'data-internal-outline-links': '' }, props.headings.map((heading, index) =>
      h('li', { key: heading.id, 'data-section': nested.value && heading.level === 2 ? '' : undefined, style: { '--outline-depth': heading.level - 2, '--outline-index': index, '--outline-near': props.nearness?.get(heading.id) } }, [
        h('a', {
          href: `#${heading.id}`,
          'aria-current': props.activeID === heading.id ? 'location' : undefined,
          onClick: (event: MouseEvent) => emit('select', event, heading.id),
        }, [h('span', heading.text)]),
      ]),
    ))
  },
})
