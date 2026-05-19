// Thrown by every API service function. The shape is normalized in
// src/lib/api/client.ts so call sites never have to inspect raw axios errors.
//
// - `status` is the HTTP status (0 for network/transport errors).
// - `code` is a machine-readable error code from the backend, or one of:
//     "NETWORK_ERROR" — no response received
//     "UNKNOWN"       — something we couldn't classify
// - `details` carries arbitrary backend payloads (validation errors, etc).
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface Paginated<T> {
  items: T[];
  total: number;
}
