/**
 * "Back" interceptors: an open sheet / dialog / game can claim the next back press (Android back button in the app;
 * the website shell may use it for its own back handling). Shared, so shared screens can register without importing
 * the app's back-button code. The app's listener is src/native/backButton.ts.
 */
type Interceptor = () => boolean; // return true if the back press was handled
const interceptors: Interceptor[] = [];

/** Let a modal/sheet claim the back button while it is open. Returns an unregister fn. */
export function registerBackInterceptor(fn: Interceptor): () => void {
  interceptors.push(fn);
  return () => {
    const i = interceptors.indexOf(fn);
    if (i >= 0) interceptors.splice(i, 1);
  };
}

/** Offers a back press to the newest interceptor first. True when one handled it. */
export function runBackInterceptors(): boolean {
  for (let i = interceptors.length - 1; i >= 0; i--) {
    if (interceptors[i]()) return true;
  }
  return false;
}
