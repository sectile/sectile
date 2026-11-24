import { createApp } from "vue";
import connextableUI from "@connextable/ui/vue";
import "@connextable/ui/styles.css";
import App from "./App.vue";

createApp(App).use(connextableUI).mount("#app");
