import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RuleBuilder } from './components/RuleBuilder';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('根节点 #root 未找到');

createRoot(container).render(
  <StrictMode>
    <RuleBuilder />
  </StrictMode>,
);
