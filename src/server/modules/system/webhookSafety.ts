import net from "node:net";
import type { RemoteProviderId } from "../../../shared/types";

const PROVIDER_HOSTS: Record<RemoteProviderId, { hosts: string[]; pathPrefix: string }> = {
  discord: {
    hosts: ["discord.com", "discordapp.com"],
    pathPrefix: "/api/webhooks/",
  },
  telegram: {
    hosts: ["api.telegram.org"],
    pathPrefix: "/bot",
  },
  whatsapp: {
    hosts: ["graph.facebook.com"],
    pathPrefix: "/v",
  },
};

export function validateOutboundWebhookUrl(
  provider: RemoteProviderId,
  rawUrl: string
): { ok: true; normalizedUrl: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s\r\n\0]/.test(trimmed)) {
    return { ok: false, error: "Webhook URL must be a non-empty URL without whitespace or control characters." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Webhook URL is not a valid URL." };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: `Blocked protocol "${parsed.protocol}" — only https:// webhooks on allowlisted hosts are permitted.`,
    };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: "Webhook URL must not embed credentials." };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    net.isIP(hostname) !== 0
  ) {
    return {
      ok: false,
      error: `Blocked SSRF target hostname "${hostname}" — private IPs, localhost, and IP literals are forbidden.`,
    };
  }

  const rule = PROVIDER_HOSTS[provider];
  if (!rule.hosts.includes(hostname)) {
    return {
      ok: false,
      error: `Host "${hostname}" is not in the ${provider} SSRF allowlist (${rule.hosts.join(", ")}).`,
    };
  }

  if (!parsed.pathname.startsWith(rule.pathPrefix)) {
    return {
      ok: false,
      error: `Webhook path for ${provider} must start with "${rule.pathPrefix}".`,
    };
  }

  return { ok: true, normalizedUrl: parsed.toString() };
}
