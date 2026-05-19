import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Session, User } from "@/types";

import { AUTH_HINT_COOKIE, encodeRoleHint } from "./auth-cookie";

// Persisted slice — what we write to localStorage. Everything else (e.g.
// `isHydrated`) is in-memory only.
interface PersistedAuth {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
}

interface AuthState extends PersistedAuth {
  isHydrated: boolean;
}

interface AuthActions {
  setSession: (session: Session) => void;
  clearSession: () => void;
  _markHydrated: () => void;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  isHydrated: false,
};

// ---- Role-hint cookie ----
//
// Middleware (src/middleware.ts) runs on the server and cannot read the
// Zustand store. We mirror the user's role into a non-HttpOnly cookie so
// middleware can decide which route group a request is allowed into. The
// cookie is a hint, not a credential — the access token in localStorage is
// still what authorises real API calls. When the backend issues real session
// cookies, this whole helper goes away.
const HINT_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function writeRoleHint(user: User | null): void {
  if (typeof document === "undefined") return;
  if (user) {
    const value = encodeRoleHint({
      role: user.role,
      kycStatus: user.role === "agent" ? user.kycStatus : undefined,
    });
    document.cookie = `${AUTH_HINT_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=${HINT_MAX_AGE_SECONDS}`;
  } else {
    document.cookie = `${AUTH_HINT_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`;
  }
}

// Why `skipHydration: true` + manual rehydrate-on-mount:
// Persist would otherwise read localStorage during the first synchronous
// render, producing different output on the server (no storage) than on the
// client (with storage), which trips React's hydration check. We instead
// render the initial empty state on both sides and pull from storage after
// the first commit. The QueryProvider effect triggers rehydrate.
export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set) => ({
      ...initialState,
      setSession: (session) => {
        writeRoleHint(session.user);
        set({
          user: session.user,
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
        });
      },
      clearSession: () => {
        writeRoleHint(null);
        set({ user: null, accessToken: null, refreshToken: null });
      },
      _markHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: "lyfe.auth",
      version: 1,
      // sessionStorage (per-tab, cleared on close) instead of localStorage so
      // that closing the browser tab returns the user to sign-in. Within a
      // single tab, a page refresh still hydrates the session — matching the
      // "refreshing the page keeps you signed in" requirement.
      storage: createJSONStorage(() => sessionStorage),
      // Persist only the credential fields — never `isHydrated`.
      partialize: (state): PersistedAuth => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
      skipHydration: true,
      onRehydrateStorage: () => (state) => {
        state?._markHydrated();
        // Re-emit the role-hint cookie on every reload so it survives a
        // browser session restore where the cookie expired but localStorage
        // didn't.
        if (state?.user) writeRoleHint(state.user);
      },
    },
  ),
);
