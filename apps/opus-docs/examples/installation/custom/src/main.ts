import { createApp } from "vue";
import SectileOpus from "@sectile/opus/vue";
import "@sectile/opus/styles.css";
import App from "./App.vue";

const options = { prefix: "App" } as const;
type Registration = typeof options;

declare module "@sectile/opus/vue" {
  interface VueComponentRegistration extends Registration {}
}

createApp(App).use(SectileOpus, options).mount("#app");
