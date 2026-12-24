import { h, inject, type Component, type PropType, type VNode, type VNodeProps } from 'vue'
import { observeElementIntersection } from '../../utils/element-intersection'

/**
 * A link destination passed unchanged to the provided link component: a URL or path, or a
 * route location object such as a vue-router `RouteLocationRaw`. Opus has no router
 * dependency, so the application's link component owns the object's meaning.
 */
export type LinkDestination = string | object

// Keep the provider key stable across builds of the Nuxt module and UI library.
export const linkComponentKey = '@sectile/opus/button-link'

type PrefetchTrigger = 'visibility' | 'interaction'

export interface LinkPrefetchProps {
  prefetch?: boolean | undefined
  prefetchOn?: PrefetchTrigger | Partial<Record<PrefetchTrigger, boolean>> | undefined
  noPrefetch?: boolean | undefined
}

export const linkProps = {
  href: String as PropType<string | undefined>,
  to: [String, Object] as PropType<LinkDestination | undefined>,
  external: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  replace: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  prefetch: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  prefetchOn: [String, Object] as PropType<LinkPrefetchProps['prefetchOn']>,
  noPrefetch: { type: Boolean as PropType<boolean | undefined>, default: undefined },
}

/** What the link component gives the slot of a `custom` link. NuxtLink gives all of it. */
export interface LinkSlot {
  href?: string
  target: string | null
  rel: string | null
  isExternal: boolean
  navigate(event: MouseEvent): unknown
  prefetch(): Promise<void>
  shouldPrefetch(trigger: PrefetchTrigger): boolean
}

const visibleLinks = new WeakMap<HTMLAnchorElement, { stop: () => void; prefetch: () => void }>()

function stopObservingLink(element: HTMLAnchorElement) {
  const observation = visibleLinks.get(element)
  visibleLinks.delete(element)
  observation?.stop()
}

function prefetchHandlers(link: LinkSlot) {
  function prefetchLink(element: Element, trigger: PrefetchTrigger) {
    if (element.matches('a[href]:not([aria-disabled="true"])') && link.shouldPrefetch(trigger)) {
      void link.prefetch()
    }
  }

  function onInteraction(event: Event) {
    prefetchLink(event.currentTarget as Element, 'interaction')
  }

  function observeVisibility(vnode: VNode) {
    const element = vnode.el as Element | null
    const Anchor = element?.ownerDocument?.defaultView?.HTMLAnchorElement
    if (!Anchor || !(element instanceof Anchor)) return
    if (!link.shouldPrefetch('visibility')) {
      stopObservingLink(element)
      return
    }

    const prefetch = () => prefetchLink(element, 'visibility')
    const observation = visibleLinks.get(element)
    if (observation) {
      observation.prefetch = prefetch
      return
    }
    const stop = observeElementIntersection(element, entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      const current = visibleLinks.get(element)
      stopObservingLink(element)
      current?.prefetch()
    })
    if (stop) visibleLinks.set(element, { stop, prefetch })
  }

  return {
    onPointerenter: onInteraction,
    onPointerdown: onInteraction,
    onFocus: onInteraction,
    onVnodeMounted: observeVisibility,
    onVnodeUpdated: observeVisibility,
    onVnodeBeforeUnmount: (vnode: VNode) => stopObservingLink(vnode.el as HTMLAnchorElement),
  }
}

export function useLinkComponent() {
  return inject<Component | null>(linkComponentKey, null)
}

export function useLinkRenderer() {
  const Link = useLinkComponent()

  return (
    props: LinkPrefetchProps & {
      href?: string | undefined
      to?: LinkDestination | undefined
      external?: boolean | undefined
      replace?: boolean | undefined
    },
    attrs: Record<string, unknown>,
    renderAnchor: (attributes: VNodeProps & Record<string, unknown>) => VNode,
    native = false,
  ): VNode => {
    const destination = props.to ?? props.href
    const href = typeof destination === 'string' ? destination : props.href
    const download = attrs['download'] != null && attrs['download'] !== false
    const pageFragment = typeof destination === 'string' && destination.startsWith('#')
    if (!Link || destination == null || native || download || pageFragment) {
      return renderAnchor({ href })
    }

    return h(Link, {
      custom: true,
      to: destination,
      external: props.external,
      replace: props.replace,
      prefetch: props.prefetch,
      prefetchOn: props.prefetchOn,
      noPrefetch: props.noPrefetch,
      target: attrs['target'],
      rel: attrs['rel'],
    }, {
      default: (link: LinkSlot) => renderAnchor({
        href: link.href,
        target: link.target ?? undefined,
        rel: link.rel ?? undefined,
        ...prefetchHandlers(link),
        onClick: link.isExternal ? undefined : (event: MouseEvent) => {
          if (!event.defaultPrevented) void link.navigate(event)
        },
      }),
    })
  }
}
