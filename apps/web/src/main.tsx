import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import '@skyhood/ui/fonts.css';
import './styles/app.css';
import { initMonitoring, reportError } from './lib/monitoring';
import { initVisitCounter } from './lib/visits';
import { initInstall } from './pwa/install';
import { loadMessages, startInEnglish } from './i18n';
import { useLanguageStore } from './store/languageStore';

initMonitoring();
initVisitCounter();
initInstall();

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');
const root = createRoot(container);

function render(): void {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

// A non-English UI waits for its dictionary so the first paint is already translated.
// If it can't load, the app still starts, in English.
loadMessages(useLanguageStore.getState().language)
  .catch((error: unknown) => {
    reportError('Failed to load language', error);
    startInEnglish();
  })
  .finally(render);
