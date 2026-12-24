import { createApp } from 'vue'
import { RouterLink } from 'vue-router'
import SectileOpus from '@sectile/opus/vue'
import App from './App.vue'
import { router } from './router'

createApp(App).use(router).use(SectileOpus, { link: RouterLink }).mount('#app')
