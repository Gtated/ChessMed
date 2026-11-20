import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

// Client helper to get or initialize persistent anonymous visitor and session IDs
const getVisitorId = (): string => {
  try {
    let vid = localStorage.getItem('chessmed_vid');
    if (!vid) {
      vid = `v_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem('chessmed_vid', vid);
    }
    return vid;
  } catch {
    return `v_anon_${Math.random().toString(36).substring(2, 9)}`;
  }
};

const getSessionId = (): string => {
  try {
    let sid = sessionStorage.getItem('chessmed_sid');
    if (!sid) {
      sid = `s_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      sessionStorage.setItem('chessmed_sid', sid);
    }
    return sid;
  } catch {
    return `s_anon_${Math.random().toString(36).substring(2, 9)}`;
  }
};

// Helper: inject Google Analytics 4 (GA4) tag dynamically if configured
export function injectGA4(measurementId: string) {
  if (!measurementId || typeof window === 'undefined') return;
  const cleanId = measurementId.trim();
  if (!cleanId.startsWith('G-')) return;

  const scriptId = 'google-analytics-gtag';
  if (document.getElementById(scriptId) || document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
    return;
  }

  const script = document.createElement('script');
  script.id = scriptId;
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${cleanId}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer?.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', cleanId, {
    send_page_view: false // We control page_view manually on route changes
  });
}

// Global Custom Event Dispatcher for conversion tracking
export function trackCustomEvent(eventName: string, eventData?: Record<string, any>) {
  try {
    const visitorId = getVisitorId();
    const sessionId = getSessionId();
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const deviceType = typeof window !== 'undefined'
      ? (window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop')
      : 'desktop';
    const timezone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

    // 1. Post to self-hosted analytics engine
    fetch('/api/analytics/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
        title: typeof document !== 'undefined' ? document.title : '',
        referrer: typeof document !== 'undefined' ? document.referrer : '',
        sessionId,
        visitorId,
        isMobile,
        deviceType,
        timezone,
        eventType: eventName,
        eventData
      }),
      keepalive: true
    }).catch(() => {});

    // 2. Dispatch to GA4 if initialized
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, eventData);
    }
  } catch (err) {
    console.warn('[ANALYTICS DISPATCH NOTICE]', err);
  }
}

export default function AnalyticsTracker() {
  const location = useLocation();
  const lastLoggedPathRef = useRef<string>('');
  const gaInitializedRef = useRef<boolean>(false);

  // Initialize GA4 once on mount if Measurement ID is configured on server or in environment
  useEffect(() => {
    let isMounted = true;

    // Check env var first
    const envMeasurementId = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID;
    if (envMeasurementId && String(envMeasurementId).trim().startsWith('G-')) {
      injectGA4(envMeasurementId.trim());
      gaInitializedRef.current = true;
    }

    // Check server stored configuration
    fetch('/api/analytics/config')
      .then(res => res.json())
      .then(data => {
        if (!isMounted) return;
        const gaId = data?.gaMeasurementId;
        if (gaId && String(gaId).trim().startsWith('G-') && !gaInitializedRef.current) {
          injectGA4(gaId.trim());
          gaInitializedRef.current = true;
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Track pageviews on location changes
  useEffect(() => {
    const currentPath = location.pathname + location.search;

    // Ignore admin portals to avoid polluting student traffic data
    if (location.pathname.startsWith('/tournament-admin') || location.pathname.startsWith('/play-zone/admin')) {
      return;
    }

    // Prevent duplicate logs on same path
    if (lastLoggedPathRef.current === currentPath) {
      return;
    }
    lastLoggedPathRef.current = currentPath;

    const timer = setTimeout(() => {
      const visitorId = getVisitorId();
      const sessionId = getSessionId();
      const isMobile = window.innerWidth < 768;
      const deviceType = window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

      // 1. Log to Self-Hosted Engine
      fetch('/api/analytics/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: currentPath,
          title: document.title,
          referrer: document.referrer,
          sessionId,
          visitorId,
          isMobile,
          deviceType,
          timezone,
          eventType: 'pageview'
        }),
        keepalive: true
      }).catch(() => {});

      // 2. Log to Google Analytics 4
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'page_view', {
          page_path: currentPath,
          page_title: document.title
        });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [location.pathname, location.search]);

  return null;
}
