import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';

const app = document.getElementById('app');
if (!app) throw new Error('挂载点 #app 不存在');

export default mount(App, { target: app });
