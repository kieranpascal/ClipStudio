import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CrawlerFeedRecord,
  CrawlerFeedType,
  JobRecord,
  NewsBriefRecord,
  TrendItemRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useResearchTrends(enabled: boolean) {
  return useQuery({
    queryKey: ["research", "trends"],
    queryFn: () =>
      apiFetch<{ trends: TrendItemRecord[]; trackedGames: string[] }>("/api/research/trends"),
    enabled,
  });
}

export function useTrendsActionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      focus?: string;
      niche?: string;
      pinTopicId?: string;
      trackGameName?: string;
    }) =>
      apiFetch<{ trends: TrendItemRecord[]; trackedGames: string[]; provider?: string }>(
        "/api/research/trends",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
    },
  });
}

export function useResearchNews(enabled: boolean, category = "all") {
  return useQuery({
    queryKey: ["research", "news", category],
    queryFn: () =>
      apiFetch<{ items: NewsBriefRecord[] }>(
        `/api/research/news?category=${encodeURIComponent(category)}`
      ),
    enabled,
  });
}

export function useNewsActionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      focus?: string;
      category?: string;
      feedToPlaybookSignalId?: string;
    }) =>
      apiFetch<{ items: NewsBriefRecord[]; promotedRuleId?: string }>(
        "/api/research/news",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
    },
  });
}

export function useResearchCrawlers(enabled: boolean) {
  return useQuery({
    queryKey: ["research", "crawlers"],
    queryFn: () =>
      apiFetch<{
        crawlers: CrawlerFeedRecord[];
        recentJobs: JobRecord[];
        scheduler: { running: boolean; schedules: Array<{ id: string; jobType: string; nextRunAt: string }> };
      }>("/api/research/crawlers"),
    enabled,
  });
}

export function useCreateCrawlerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      feedType: CrawlerFeedType;
      targetUrlOrQuery: string;
      niche?: string;
      platform?: string;
      cadenceHours?: number;
    }) =>
      apiFetch<{ crawler: CrawlerFeedRecord }>("/api/research/crawlers", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research", "crawlers"] });
    },
  });
}

export function usePatchCrawlerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; active?: boolean; cadenceHours?: number }) => {
      const { id, ...body } = input;
      return apiFetch<{ crawler: CrawlerFeedRecord }>(
        `/api/research/crawlers/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research", "crawlers"] });
    },
  });
}

export function useDeleteCrawlerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/research/crawlers/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research", "crawlers"] });
    },
  });
}

export function useRunCrawlerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ job: JobRecord; crawler: CrawlerFeedRecord }>(
        `/api/research/crawlers/${encodeURIComponent(id)}/run`,
        { method: "POST" }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
