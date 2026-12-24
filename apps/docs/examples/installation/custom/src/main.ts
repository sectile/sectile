import { createApp } from 'vue'
import SectileOpusComponents from '@sectile/opus/vue/components'
import '@sectile/opus/styles.css'
import App from './App.vue'

const options = { prefix: 'App' } as const
type Registration = typeof options

declare module '@sectile/opus/vue/components' {
  interface VueComponentRegistration extends Registration {}
}

createApp(App).use(SectileOpusComponents, options).mount('#app')
