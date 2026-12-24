import { createApp } from 'vue'
import SectileOpusComponents from '@sectile/opus/vue/components'
import '@sectile/opus/styles.css'
import App from './App.vue'

createApp(App).use(SectileOpusComponents).mount('#app')
