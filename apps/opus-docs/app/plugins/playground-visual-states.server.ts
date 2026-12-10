import { h } from "vue";
import { renderToString } from "vue/server-renderer";
import PlaygroundStaticVisualStates from "~/components/playground/PlaygroundStaticVisualStates.vue";
import { visualStateKey, visualStateStylesheet } from "~/utils/playground-visual-states";
import { snapshotVisualStates } from "../../build/visual-state-snapshot";

const pendingSection = /<section\b[^>]*\sdata-visual-states="pending"[^>]*>[\s\S]*?<\/section>/;

export default defineNuxtPlugin({
  name: "playground-visual-states",
  enforce: "pre",
  setup(nuxtApp) {
    const stylesheet = visualStateStylesheet(useRuntimeConfig().app.baseURL);

    nuxtApp.hook("app:rendered", async ({ renderResult }) => {
      if (!renderResult || !pendingSection.test(renderResult.html)) return;
      const snapshot = snapshotVisualStates(renderResult.html) ?? null;
      const path = await nuxtApp.runWithContext(() => useRoute().path);
      nuxtApp.payload.data[visualStateKey(path)] = snapshot;
      const section = snapshot ? await renderToString(h(PlaygroundStaticVisualStates, { snapshot, stylesheet })) : "<!---->";
      renderResult.html = renderResult.html.replace(pendingSection, () => section);
    });
  },
});
