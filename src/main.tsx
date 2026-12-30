import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { KovaClerkProvider } from './contexts/ClerkContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <KovaClerkProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </KovaClerkProvider>
  </ErrorBoundary>
);

let fontsActivated = false;
let fontsTimer: number | null = null;
const interactionEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

const activateFonts = () => {
  if (fontsActivated) return;
  fontsActivated = true;
  if (fontsTimer !== null) {
    window.clearTimeout(fontsTimer);
    fontsTimer = null;
  }
  for (const ev of interactionEvents) {
    window.removeEventListener(ev, activateFonts);
  }
  const fontsLink = document.getElementById('kova-google-fonts') as HTMLLinkElement | null;
  if (fontsLink) {
    fontsLink.media = 'all';
  }
};

const armFonts = () => {
  for (const ev of interactionEvents) {
    window.addEventListener(ev, activateFonts, { once: true, passive: true });
  }
  fontsTimer = window.setTimeout(activateFonts, 4500);
};

if (document.readyState === 'complete') {
  armFonts();
} else {
  window.addEventListener('load', armFonts, { once: true });
}
