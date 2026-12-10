<script setup lang="ts">
import { onMounted, useTemplateRef, type Directive } from "vue";
import { visualExampleStyles, type VisualStateSnapshot } from "~/utils/playground-visual-states";

// The parser attaches declarative shadow roots, so hydration must not assign the markup again.
const vShadowContents: Directive<HTMLElement, string> = {
  getSSRProps: ({ value }) => ({ innerHTML: value }),
  mounted(host, { value }) {
    if (host.shadowRoot) return;
    if (typeof host.setHTMLUnsafe === "function") host.setHTMLUnsafe(value);
    else host.innerHTML = value;
  },
};

const { snapshot, stylesheet } = defineProps<{ snapshot: VisualStateSnapshot; stylesheet: string }>();
const section = useTemplateRef<HTMLElement>("section");
const exampleStyles = snapshot.styleScopes.length ? `<!--playground-example-scopes:${snapshot.styleScopes.join(" ")}-->` : "";

// A parsed stylesheet link in a shadow root blocks the first paint, although the samples sit below the page
// introduction. The print medium lets the browser fetch it at low priority until the section mounts.
function shadowContents(html: string) {
  const href = stylesheet.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  return `<template shadowrootmode="open"><style>:host > [data-interaction-specimen] { visibility: var(--docs-interaction-visibility, hidden) }</style><link rel="stylesheet" href="${href}" media="print" data-visual-states-stylesheet><noscript><link rel="stylesheet" href="${href}"></noscript>${exampleStyles}${html}</template>`;
}

onMounted(() => {
  const hosts = section.value?.querySelectorAll<HTMLElement>("[data-interaction]");
  if (!hosts?.length) return;
  const scopes = new Set(snapshot.styleScopes);
  let css: string | undefined;
  for (const host of hosts) {
    let root = host.shadowRoot;
    if (!root) {
      // Browsers without setHTMLUnsafe leave the declarative template in the light DOM.
      const template = host.querySelector<HTMLTemplateElement>("template[shadowrootmode]");
      if (!template) continue;
      root = host.attachShadow({ mode: "open" });
      root.append(template.content);
      template.remove();
    }
    root.querySelector("link[data-visual-states-stylesheet]")?.removeAttribute("media");
    if (!scopes.size || root.querySelector("style[data-example-styles]")) continue;
    css ??= visualExampleStyles(host.ownerDocument, scopes);
    if (css) {
      const style = host.ownerDocument.createElement("style");
      style.textContent = css;
      root.append(style);
    }
  }
});
</script>

<template>
  <section ref="section" class="playground-visual-states" aria-labelledby="visual-states" data-visual-states="static">
    <h3 id="visual-states" data-playground-heading tabindex="-1">{{ snapshot.heading }}</h3>
    <p v-if="snapshot.keyboardScroll"><kbd>Tab</kbd>으로 위 예제의 스크롤 영역에 들어간 뒤 <kbd>방향키</kbd>로 내용을 탐색할 수 있습니다.</p>
    <div v-else class="playground-visual-states__grid" :data-roomy="snapshot.roomy || undefined" :data-count="snapshot.samples.length">
      <figure v-for="sample in snapshot.samples" :key="sample.key" class="playground-visual-states__card">
        <div class="playground-visual-states__sample" :data-interaction="sample.key" :data-fill="snapshot.fill || undefined"
          inert aria-hidden="true" v-shadow-contents="shadowContents(sample.html)" />
        <figcaption>{{ sample.label }}</figcaption>
      </figure>
    </div>
  </section>
</template>
