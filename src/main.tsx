import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ThemeManagerProvider} from './context/ThemeManagerContext';
import './index.css';

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(
  <ThemeManagerProvider>
    <App />
  </ThemeManagerProvider>,
);
