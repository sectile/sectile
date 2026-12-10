import { createApp } from "vue";
import SectileOpus from "@sectile/opus/vue";
import "@sectile/opus/styles.css";
import App from "./App.vue";

createApp(App).use(SectileOpus).mount("#app");
