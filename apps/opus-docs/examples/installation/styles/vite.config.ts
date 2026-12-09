import ConnextableUI from "@connextable/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), ConnextableUI({
    css: { components: ["Button", "Form", "FormField", "Input", "Popover", "Select"] },
  })],
});
