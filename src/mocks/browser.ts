import { setupWorker } from "msw/browser";

import { handlers } from "./handlers";

// `setupWorker` registers a Service Worker that intercepts every fetch/XHR
// the page makes. The worker file itself (mockServiceWorker.js) is generated
// by `npx msw init public/ --save` and served from /public.
export const worker = setupWorker(...handlers);
