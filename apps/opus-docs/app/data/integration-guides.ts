import { docsTopics } from "./docs-navigation";
import { nuxtLogo, viteLogo, vueLogo } from "./technology-logos";

export const frameworkGuides = [
  { ...docsTopics.nuxt, title: "Nuxt에 연결하기", logo: nuxtLogo },
  { ...docsTopics.vite, title: "Vue + Vite에 연결하기", logo: viteLogo },
  { ...docsTopics.vue, title: "Plain Vue에 연결하기", logo: vueLogo },
] as const;

export const integrationGuides = [...frameworkGuides, docsTopics.webview] as const;
