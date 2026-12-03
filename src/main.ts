import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { startNavigation } from './lib/navigation'

const app = mount(App, {
  target: document.getElementById('app')!,
})

startNavigation()

export default app
