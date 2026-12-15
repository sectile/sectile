export default defineNuxtConfig({
  modules: ['@sectile/opus/nuxt'],
  sectile: {
    css: { components: ['Button', 'Form', 'FormField', 'Popover', 'Select', 'TextField'] },
  },
})
