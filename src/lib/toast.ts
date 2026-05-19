import { toast as sonner } from "sonner";

// Thin wrapper around sonner. Every call site imports from here so that:
//   1. We can swap the underlying toast library without touching consumers
//   2. We can attach product defaults (e.g. consistent duration, position)
//      in one place
//   3. We can prefix or log toasts for analytics / Sentry breadcrumbs later
//
// Only the three call shapes the app uses are re-exported.

interface ToastOptions {
  description?: string;
  duration?: number;
}

function showSuccess(message: string, options?: ToastOptions): void {
  sonner.success(message, options);
}

function showError(message: string, options?: ToastOptions): void {
  sonner.error(message, options);
}

function showInfo(message: string, options?: ToastOptions): void {
  // Sonner has no first-class "info" variant; the default toast is the
  // neutral one we want here. Renamed locally so callers stay explicit.
  sonner(message, options);
}

export const toast = {
  success: showSuccess,
  error: showError,
  info: showInfo,
};
