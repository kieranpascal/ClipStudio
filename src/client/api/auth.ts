import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AuthUserProfile,
  SecretVaultSummary,
  SessionScope,
  UserPreferences,
} from "../../shared/types";
import { apiFetch } from "./client";

export interface AuthStatusResponse {
  initialized: boolean;
  hasCookieOrToken: boolean;
}

export interface AuthMeResponse {
  user: AuthUserProfile;
  scope: SessionScope;
}

export function useAuthStatus() {
  return useQuery({
    queryKey: ["auth", "status"],
    queryFn: () => apiFetch<AuthStatusResponse>("/api/auth/status"),
    staleTime: 10_000,
  });
}

export function useAuthMe(enabled = true) {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiFetch<AuthMeResponse>("/api/auth/me"),
    enabled,
    retry: false,
  });
}

export function useRegisterMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; displayName: string; password: string }) =>
      apiFetch<{ user: AuthUserProfile; expiresAt: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["auth"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useLoginMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiFetch<{ user: AuthUserProfile; expiresAt: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["auth"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useLogoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ signedOut: boolean }>("/api/auth/logout", { method: "POST" }),
    onSuccess: () => {
      qc.clear();
    },
  });
}

export function useUpdatePreferencesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<UserPreferences>) =>
      apiFetch<{ user: AuthUserProfile }>("/api/auth/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

export function useCreateScopedTokenMutation() {
  return useMutation({
    mutationFn: (input: { scope: "mcp" | "worker"; expiresInDays?: number }) =>
      apiFetch<{ token: string; scope: string; expiresAt: string }>(
        "/api/auth/tokens",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
  });
}

export function useVaultSecrets(enabled: boolean) {
  return useQuery({
    queryKey: ["auth", "vault"],
    queryFn: () => apiFetch<{ secrets: SecretVaultSummary[] }>("/api/auth/vault"),
    enabled,
  });
}

export function useUpsertVaultSecretMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { keyName: string; value: string }) =>
      apiFetch<{ secret: SecretVaultSummary }>("/api/auth/vault", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["auth", "vault"] });
      void qc.invalidateQueries({ queryKey: ["system", "stats"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function useDeleteVaultSecretMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (keyName: string) =>
      apiFetch<{ deleted: boolean; keyName: string }>(
        `/api/auth/vault/${encodeURIComponent(keyName)}`,
        { method: "DELETE" }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["auth", "vault"] });
      void qc.invalidateQueries({ queryKey: ["system", "stats"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}
