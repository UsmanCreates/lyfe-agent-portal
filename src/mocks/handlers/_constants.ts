// Base URL the axios client points at. We read it from the same env var the
// real client uses so handlers and client agree on the URL space. The trailing
// slash, if any, is stripped so we can safely interpolate `${API_BASE}/path`.
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000/api/v1"
).replace(/\/$/, "");
