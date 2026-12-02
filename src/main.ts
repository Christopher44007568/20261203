import './app.css';
import App from './App.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('#app root element not found');

target.innerHTML = '';
const app = new App({ target });

export default app;
