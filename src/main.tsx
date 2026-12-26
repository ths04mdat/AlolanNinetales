import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/design-tokens.css';
import './styles/chalk-theme.css';
import App from './App';

const StudioApp = lazy(() => import('./components/studio/StudioApp'));
const isStudioRoute =
  typeof window !== 'undefined' &&
  (window.location.pathname === '/studio' || window.location.pathname.startsWith('/studio/'));

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      {isStudioRoute ? (
        <Suspense
          fallback={
            <div
              role="status"
              aria-live="polite"
              className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-sm text-[var(--chalk-dust)]"
            >
              Loading Studio…
            </div>
          }
        >
          <StudioApp />
        </Suspense>
      ) : (
        <App />
      )}
    </StrictMode>,
  );
}
