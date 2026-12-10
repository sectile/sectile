import { createApp } from "vue";
import ConnextableUI from "@connextable/ui/vue";
import "@connextable/ui/styles.css";
import App from "./App.vue";

const options = { prefix: "App" } as const;
type Registration = typeof options;

declare module "@connextable/ui/vue" {
  interface VueComponentRegistration extends Registration {}
}

createApp(App).use(ConnextableUI, options).mount("#app");
