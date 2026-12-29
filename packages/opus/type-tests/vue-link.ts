import sectileOpus, { type ImageURLResolver, type SectileOpusVueOptions } from '@sectile/opus/vue'
import sectileOpusComponents from '@sectile/opus/vue/components'
import { createApp, type FunctionalComponent, type VNodeChild } from 'vue'

/** The public type of vue-router's `RouterLink`: a class that gives its slot the resolved link. */
declare const RouterLink: {
  new(): {
    $props: { to: string | object; custom?: boolean; replace?: boolean }
    $slots: { default?: (link: { href: string; navigate(event?: MouseEvent): Promise<void> }) => VNodeChild }
  }
}

const app = createApp({})
app.use(sectileOpus, { link: RouterLink })
app.use(sectileOpusComponents)
app.use(sectileOpusComponents, { prefix: 'O' })

const plain: FunctionalComponent<{ to: string }> = () => null
const options: SectileOpusVueOptions = { link: plain }
void options

const imageURL: ImageURLResolver = ({ src, width }) => `https://images.example.com/${width}${src}`
app.use(sectileOpus, { imageURL })
app.use(sectileOpus, { link: RouterLink, imageURL })
// @ts-expect-error An image has one address for each width.
app.use(sectileOpus, { imageURL: ({ src }) => [src] })

// @ts-expect-error A link is a component, not its registered name.
app.use(sectileOpus, { link: 'RouterLink' })
// @ts-expect-error The plugin only connects the router and the image service, so it needs one of them.
app.use(sectileOpus)
// @ts-expect-error Components are registered by @sectile/opus/vue/components.
app.use(sectileOpus, { prefix: 'O', link: RouterLink })
