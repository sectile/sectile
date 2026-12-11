import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import InternalStaticVisualStates from '~/components/internal/InternalStaticVisualStates.vue'
import { visualStateKey, visualStateStylesheet } from '~/utils/internal-visual-states'
import { snapshotVisualStates } from '../../build/visual-state-snapshot'

const pendingSection = /<section\b[^>]*\sdata-visual-states="pending"[^>]*>[\s\S]*?<\/section>/

export default defineNuxtPlugin({
  name: 'internal-visual-states',
  enforce: 'pre',
  setup(nuxtApp) {
    const stylesheet = visualStateStylesheet(useRuntimeConfig().app.baseURL)

    nuxtApp.hook('app:rendered', async ({ renderResult }) => {
      if (!renderResult || !pendingSection.test(renderResult.html)) return
      const snapshot = snapshotVisualStates(renderResult.html) ?? null
      const path = await nuxtApp.runWithContext(() => useRoute().path)
      nuxtApp.payload.data[visualStateKey(path)] = snapshot
      const section = snapshot ? await renderToString(h(InternalStaticVisualStates, { snapshot, stylesheet })) : '<!---->'
      renderResult.html = renderResult.html.replace(pendingSection, () => section)
    })
  },
})
