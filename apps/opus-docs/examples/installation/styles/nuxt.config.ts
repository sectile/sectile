export default defineNuxtConfig({
  modules: ["@connextable/ui/nuxt"],
  connextableUI: {
    css: { components: ["Button", "Form", "FormField", "Input", "Popover", "Select"] },
  },
});
