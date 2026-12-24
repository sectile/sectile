import { defineComponent, h, type Component } from 'vue'
import { linkProps, type LinkSlot } from './link-component'

/** The part of the slot of a `custom` vue-router `RouterLink` that Opus reads. */
interface RouterLinkSlot {
  href: string
  navigate(event?: MouseEvent): unknown
}

const absoluteURL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i
const noop = () => {}
const noPrefetch = async () => {}
const never = () => false

/**
 * Gives the link component of a router the properties and the slot that Opus uses, which are those of NuxtLink. The
 * router draws and follows the links to its own routes. A destination it does not own, an `external` one and one that
 * opens in another window are native anchors, and `external` never reaches the router's link as an attribute.
 */
export function adaptLinkComponent(Link: Component): Component {
  return defineComponent({
    name: 'OpusLinkAdapter',
    inheritAttrs: false,
    props: { ...linkProps, custom: Boolean, target: String, rel: String },
    setup(props, { attrs, slots }) {
      return () => {
        const to = props.to ?? props.href
        const path = typeof to === 'string' ? to : undefined
        const absolute = path !== undefined && absoluteURL.test(path)
        const opens = Boolean(props.target && props.target !== '_self')
        const foreign = absolute || Boolean(props.external) || Boolean(path?.startsWith('#'))
        const target = props.target ?? null
        const rel = props.rel ?? (absolute || opens ? 'noopener noreferrer' : null)

        const draw = (href: string, navigate?: RouterLinkSlot['navigate']) => props.custom
          ? slots['default']?.({
            href, target, rel, isExternal: !navigate, navigate: navigate ?? noop, prefetch: noPrefetch, shouldPrefetch: never,
          } satisfies LinkSlot)
          : h('a', { ...attrs, href, target, rel }, slots['default']?.())

        if (foreign && path !== undefined) return draw(path)
        // The router resolves the address; only a link that stays in this window also navigates through it.
        const native = foreign || opens
        if (props.custom || native) {
          return h(Link, { to, replace: props.replace, custom: true }, {
            default: (link: RouterLinkSlot) => draw(link.href, native ? undefined : link.navigate),
          })
        }
        return h(Link, { ...attrs, to, replace: props.replace, target, rel }, slots)
      }
    },
  })
}
