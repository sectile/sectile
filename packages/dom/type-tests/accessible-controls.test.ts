import { getCarouselControlLabel, getCarouselIndicatorLabel } from '@sectile/dom/carousel'
import { getPaginationItemLabel } from '@sectile/dom/pagination'
import { createReorder } from '@sectile/dom/reorder'
import { getTagsInputRemoveLabel } from '@sectile/dom/tags-input'

const label: string = getCarouselIndicatorLabel(1, 0, 1, (id: number) => String(id))
const pause: string = getCarouselControlLabel('pause', true)
const item: string | undefined = getPaginationItemLabel({ type: 'page', page: 1, selected: true })
const remove: string = getTagsInputRemoveLabel('tag', 0)
void [label, pause, item, remove]

createReorder({
  root: document.createElement('div'),
  nodes: [{ id: 'lane', parentID: null }, { id: 'card', parentID: 'lane' }] as const,
  layout: 'columns',
  edgeScroll: false,
  onKeyboardFocus(id, previous, origin, state) {
    const source: 'lane' | 'card' = id
    const nodeID: 'lane' | 'card' | undefined = state.nodes[0]?.id
    void [source, nodeID, previous.contains(origin)]
  },
})
