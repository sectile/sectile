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
    /** The headings under the window, whose sections are on screen. */
    shownIDs: Array as PropType<readonly string[]>,
  },
  emits: { select: (_event: MouseEvent, _id: string) => true },
  setup(props, { emit }) {
    return () => h('ul', { 'data-internal-outline-links': '' }, props.headings.map(heading =>
      h('li', { key: heading.id, style: { '--outline-depth': heading.level - 2 } }, [
        h('a', {
          href: `#${heading.id}`,
          'aria-current': props.activeID === heading.id ? 'location' : undefined,
          'data-shown': props.shownIDs?.includes(heading.id) ? '' : undefined,
          onClick: (event: MouseEvent) => emit('select', event, heading.id),
        }, heading.text),
      ]),
    ))
  },
})
