import { createApp } from 'vue'
import SectileOpus from '@sectile/opus/vue'
import App from './App.vue'

createApp(App)
  .use(SectileOpus, { imageURL: ({ src, width }) => `https://images.example.com/w_${width}${src}` })
  .mount('#app')
