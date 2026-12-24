import sectileOpus, { type SectileOpusVueOptions } from '@sectile/opus/vue'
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
app.use(sectileOpus, { components: false, prefix: 'O', link: RouterLink })
app.use(sectileOpus)

const plain: FunctionalComponent<{ to: string }> = () => null
const options: SectileOpusVueOptions = { link: plain }
void options

// @ts-expect-error A link is a component, not its registered name.
app.use(sectileOpus, { link: 'RouterLink' })
