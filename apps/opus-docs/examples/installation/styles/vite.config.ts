import SectileOpus from "@sectile/opus/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), SectileOpus({
    css: { components: ["Button", "Form", "FormField", "Input", "Popover", "Select"] },
  })],
});
