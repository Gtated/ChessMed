/**
 * Native-only runtime helpers. This file is ONLY loaded when running inside the Capacitor app
 * (see src/main.tsx), so none of it affects the website.
 */

// Your Cloud Run service. Override at build time with VITE_API_BASE_URL if the API lives on another host.
export const API_BASE: string =
  (((import.meta as any).env?.VITE_API_BASE_URL as string | undefined) || 'https://chessmed.com').replace(/\/$/, '');

// Public website origin (used for share/verify links; inside the app window.location.origin is https://localhost)
export const PUBLIC_ORIGIN = 'https://chessmed.com';

/**
 * Inside the app the page origin is https://localhost, so relative calls such as fetch('/api/...')
 * would never reach your server. This wraps window.fetch ONCE so that same-origin '/api/*' requests
 * are sent to API_BASE instead. All existing service code keeps working unchanged.
 */
export function installNativeFetch(): void {
  const w = window as any;
  if (w.__chessmedFetchPatched) return;
  w.__chessmedFetchPatched = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    try {
      if (typeof input === 'string' && input.startsWith('/api/')) {
        return originalFetch(API_BASE + input, init);
      }
      if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith('/api/')) {
        return originalFetch(API_BASE + input.pathname + input.search, init);
      }
      if (typeof Request !== 'undefined' && input instanceof Request) {
        const u = new URL(input.url);
        if (u.origin === window.location.origin && u.pathname.startsWith('/api/')) {
          return originalFetch(new Request(API_BASE + u.pathname + u.search, input), init);
        }
      }
    } catch {
      /* fall through to the original request */
    }
    return originalFetch(input as any, init);
  }) as typeof window.fetch;
}
