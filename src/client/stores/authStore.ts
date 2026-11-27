import { create } from "zustand";
import type { AuthUserProfile, SessionScope } from "../../shared/types";

interface AuthState {
  initialized: boolean;
  checked: boolean;
  user: AuthUserProfile | null;
  scope: SessionScope | null;
  setAuthSnapshot: (snapshot: {
    initialized: boolean;
    user: AuthUserProfile | null;
    scope?: SessionScope | null;
  }) => void;
  clearAuth: (initialized?: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  initialized: false,
  checked: false,
  user: null,
  scope: null,
  setAuthSnapshot: ({ initialized, user, scope = null }) =>
    set({ initialized, checked: true, user, scope }),
  clearAuth: (initialized) =>
    set((prev) => ({
      initialized: initialized ?? prev.initialized,
      checked: true,
      user: null,
      scope: null,
    })),
}));
