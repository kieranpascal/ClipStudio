export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: ApiErrorPayload;
}

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export type WorkspaceId =
  | "dashboard"
  | "research"
  | "studio"
  | "media-lab"
  | "affiliates"
  | "experiments"
  | "publish"
  | "brain"
  | "system";

export type StudioUiMode = "simple" | "pro";

export type DataMode = "live" | "forecast";

export type DashboardLens =
  | "command"
  | "pipeline"
  | "money"
  | "split-test"
  | "ai-brain";

export type DashboardDensity = "comfortable" | "compact";

export type ThemeMode = "dark" | "light";

export type ContentNiche =
  | "gaming"
  | "podcasts"
  | "tech-ai"
  | "finance"
  | "sports-irl"
  | "faceless-doc";

export type SocialPlatform =
  | "TikTok"
  | "Instagram Reels"
  | "YouTube Shorts"
  | "X Video"
  | "Snapchat Spotlight"
  | "Facebook Reels"
  | "LinkedIn Video"
  | "Reddit Native Video"
  | "Pinterest Idea Pins"
  | "Threads Video"
  | "Bluesky Video"
  | "Substack Video";

export type SupportedLocale =
  | "en"
  | "es"
  | "pt"
  | "fr"
  | "de"
  | "ja"
  | "ko"
  | "hi"
  | "ar"
  | "id"
  | "tr"
  | "it";
