import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { useGameStore } from './stores/game'
import './style.css'

const pinia = createPinia()
const app = createApp(App)
app.use(pinia)
app.mount('#app')

if (import.meta.env.DEV) {
  ;(window as unknown as { __incrementalUni?: ReturnType<typeof useGameStore> }).__incrementalUni =
    useGameStore(pinia)
}
