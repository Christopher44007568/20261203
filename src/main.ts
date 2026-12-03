import './style.css';
import './app';

const appRoot = document.querySelector<HTMLElement>('#app');
if (appRoot) {
  appRoot.replaceChildren(document.createElement('atlas-app'));
}
