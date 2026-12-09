import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import 'leaflet/dist/leaflet.css';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';

declare const __APP_BUILD_ID__: string;

const BUILD_RELOAD_GUARD_KEY = 'atlassat_reloaded_for_build';

// Register PWA service worker with safe background auto-update (no unhandled InvalidStateError)
let reloadingForSwUpdate = false;
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForSwUpdate) return;
    reloadingForSwUpdate = true;
    window.location.reload();
  });
}

function safeUpdateServiceWorker(registration: ServiceWorkerRegistration | undefined): void {
  if (!registration) return;
  if (registration.installing) return;
  if (!registration.active && !registration.waiting) return;
  try {
    void registration.update().catch(() => {
      // Ignore transient InvalidStateError / offline errors during SW lifecycle transitions
    });
  } catch {
    // Ignore synchronous InvalidStateError if registration was already unregistered
  }
}

async function checkDeployedVersion(registration?: ServiceWorkerRegistration): Promise<void> {
  if (!import.meta.env.PROD) return;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: string };
    const remoteBuildId = typeof data?.buildId === 'string' ? data.buildId : '';
    if (!remoteBuildId || remoteBuildId === __APP_BUILD_ID__) return;

    const alreadyReloadedFor = sessionStorage.getItem(BUILD_RELOAD_GUARD_KEY);
    if (alreadyReloadedFor === remoteBuildId) return;
    sessionStorage.setItem(BUILD_RELOAD_GUARD_KEY, remoteBuildId);

    safeUpdateServiceWorker(registration);
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.includes('workbox-precache'))
          .map((k) => caches.delete(k)),
      );
    }
    window.location.reload();
  } catch {
    // Ignore network/offline errors
  }
}

registerSW({
  immediate: true,
  onRegisterError() {
    // Ignore SW registration errors in restricted preview iframes
  },
  onRegisteredSW(_swUrl, registration) {
    void checkDeployedVersion(registration);
    if (!registration) return;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        safeUpdateServiceWorker(registration);
        void checkDeployedVersion(registration);
      }
    });
    window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        safeUpdateServiceWorker(registration);
        void checkDeployedVersion(registration);
      }
    }, 5 * 60 * 1000);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
