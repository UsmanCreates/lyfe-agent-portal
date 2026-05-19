import { HttpResponse, delay } from "msw";

// Every handler awaits this before producing its real response. It does two
// things: (1) adds 200–600 ms of network jitter so the UI sees realistic
// latency, (2) returns a 503 roughly 1 in 20 calls so we test error states.
// To temporarily disable failures (e.g. while screen-recording), set
// ERROR_RATE to 0.
const ERROR_RATE = 1 / 20;
const MIN_DELAY_MS = 200;
const MAX_DELAY_MS = 600;

export async function chaos(): Promise<Response | null> {
  const jitter =
    MIN_DELAY_MS + Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));
  await delay(jitter);
  if (Math.random() < ERROR_RATE) {
    return HttpResponse.json(
      {
        error: {
          code: "MOCK_RANDOM_FAILURE",
          message: "Simulated server error (set ERROR_RATE = 0 in _chaos.ts).",
        },
      },
      { status: 503 },
    );
  }
  return null;
}
