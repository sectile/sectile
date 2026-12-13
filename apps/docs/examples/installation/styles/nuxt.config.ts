export default defineNuxtConfig({
  modules: ['@sectile/opus/nuxt'],
  sectileOpus: {
    css: { components: ['Button', 'Form', 'FormField', 'Popover', 'Select', 'TextField'] },
  },
})
