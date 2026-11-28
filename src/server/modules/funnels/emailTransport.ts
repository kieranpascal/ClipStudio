import { eq } from "drizzle-orm";
import type { EmailSettingsConfig } from "../../../shared/types";
import { db } from "../../db/client";
import { workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret } from "../auth/service";
import { escapeHtml } from "../affiliates/urlSafety";
import { sendViaSmtp } from "./smtpClient";

const DEFAULT_EMAIL_SETTINGS: EmailSettingsConfig = {
  liveEmailSendingEnabled: false,
  provider: "sandbox",
  fromName: "ClipStudio Creator Desk",
  fromEmail: "studio@clipstudio.local",
  replyTo: null,
  smtpHost: "",
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: "",
};

export function getEmailSettings(): EmailSettingsConfig {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "email_settings"))
    .get();
  if (!row || !row.valueJson || typeof row.valueJson !== "object") {
    return { ...DEFAULT_EMAIL_SETTINGS };
  }
  return {
    ...DEFAULT_EMAIL_SETTINGS,
    ...(row.valueJson as Partial<EmailSettingsConfig>),
  };
}

export function updateEmailSettings(
  patch: Partial<EmailSettingsConfig>,
  actorUserId?: string
): EmailSettingsConfig {
  const current = getEmailSettings();
  const next: EmailSettingsConfig = {
    ...current,
    ...patch,
  };

  if (next.liveEmailSendingEnabled) {
    if (next.provider === "sandbox") {
      throw new Error("Choose smtp, resend, or brevo before enabling live email sending.");
    }
    if (next.provider === "resend" && !getDecryptedVaultSecret("RESEND_API_KEY")) {
      throw new Error("Store RESEND_API_KEY in Encrypted Secrets Vault before enabling live Resend sending.");
    }
    if (next.provider === "brevo" && !getDecryptedVaultSecret("BREVO_API_KEY")) {
      throw new Error("Store BREVO_API_KEY in Encrypted Secrets Vault before enabling live Brevo sending.");
    }
    if (next.provider === "smtp") {
      if (!next.smtpHost || !next.smtpUser || !getDecryptedVaultSecret("SMTP_PASS")) {
        throw new Error("Configure smtpHost, smtpUser, and SMTP_PASS in Secrets Vault before enabling live SMTP.");
      }
    }
  }

  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "email_settings", valueJson: next, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: next, updatedAt: now },
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "email_settings_updated",
    entityType: "workspace_config",
    entityId: "email_settings",
    status: "executed",
    details: {
      liveEmailSendingEnabled: next.liveEmailSendingEnabled,
      provider: next.provider,
      userId: actorUserId ?? null,
    },
  });

  return next;
}

function renderMarkdownParagraphs(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const blocks: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const escaped = escapeHtml(line)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s"<>()]+)\)/g, '<a href="$2" style="color:#E1392B;text-decoration:underline;">$1</a>');
    if (line.startsWith("## ")) {
      blocks.push(`<h2 style="margin:16px 0 8px;font-size:18px;color:#F8FAFC;">${escaped.slice(3)}</h2>`);
    } else if (line.startsWith("# ")) {
      blocks.push(`<h1 style="margin:16px 0 8px;font-size:21px;color:#F8FAFC;">${escaped.slice(2)}</h1>`);
    } else if (line.startsWith("- ")) {
      blocks.push(`<p style="margin:4px 0 4px 14px;color:#CBD5E1;">• ${escaped.slice(2)}</p>`);
    } else {
      blocks.push(`<p style="margin:10px 0;line-height:1.6;color:#CBD5E1;">${escaped}</p>`);
    }
  }
  return blocks.join("\n");
}

export function renderEmailBodies(input: {
  subject: string;
  bodyMarkdown: string;
  firstName?: string | null;
  unsubscribeUrl: string;
  ctaUrl?: string | null;
  ctaLabel?: string;
}): { html: string; text: string } {
  const greeting = input.firstName ? `Hi ${input.firstName},` : "Hi there,";
  const bodyPersonalized = input.bodyMarkdown.replace(/\{\{first_name\}\}/gi, input.firstName || "Creator");
  const bodyHtml = renderMarkdownParagraphs(bodyPersonalized);

  const ctaHtml = input.ctaUrl
    ? `<div style="margin:22px 0;">
         <a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;padding:11px 20px;background:#E1392B;color:#FFFFFF;font-weight:700;text-decoration:none;border-radius:3px;font-size:14px;">
           ${escapeHtml(input.ctaLabel || "Open Partner Resource")} →
         </a>
       </div>`
    : "";

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#0B0E14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#F8FAFC;">
  <div style="max-width:580px;margin:0 auto;background:#151922;border:1px solid #252C3B;border-radius:4px;padding:28px;">
    <div style="font-family:monospace;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#10B981;margin-bottom:10px;">
      ClipStudio Broadcast Dispatch
    </div>
    <h1 style="margin:0 0 14px;font-size:20px;color:#F8FAFC;">${escapeHtml(input.subject)}</h1>
    <p style="margin:0 0 12px;color:#E2E8F0;">${escapeHtml(greeting)}</p>
    ${bodyHtml}
    ${ctaHtml}
    <hr style="border:none;border-top:1px solid #252C3B;margin:24px 0 14px;">
    <p style="margin:0;font-size:12px;color:#94A3B8;">
      Affiliate Disclosure (#ad): Links inside may include creator partner referrals.
      <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#94A3B8;text-decoration:underline;margin-left:6px;">
        1-Click Unsubscribe
      </a>
    </p>
  </div>
</body>
</html>`;

  const text = [
    input.subject,
    "",
    greeting,
    "",
    bodyPersonalized,
    input.ctaUrl ? `\nLink: ${input.ctaUrl}` : "",
    "",
    "---",
    "Affiliate Disclosure (#ad): Links inside may include creator partner referrals.",
    `Unsubscribe: ${input.unsubscribeUrl}`,
  ].join("\n");

  return { html, text };
}

export async function deliverEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
  forceSandbox?: boolean;
}): Promise<{
  transport: "sandbox" | "smtp" | "resend" | "brevo";
  status: "sandbox_rendered" | "sent" | "failed";
  errorMessage?: string;
}> {
  const settings = getEmailSettings();
  if (
    input.forceSandbox ||
    !settings.liveEmailSendingEnabled ||
    settings.provider === "sandbox"
  ) {
    return { transport: "sandbox", status: "sandbox_rendered" };
  }

  try {
    if (settings.provider === "resend") {
      const apiKey = getDecryptedVaultSecret("RESEND_API_KEY");
      if (!apiKey) throw new Error("RESEND_API_KEY missing in Secrets Vault");
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${settings.fromName} <${settings.fromEmail}>`,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
          headers: { "List-Unsubscribe": `<${input.unsubscribeUrl}>` },
        }),
      });
      if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Resend HTTP ${resp.status}: ${body.slice(0, 200)}`);
      }
      return { transport: "resend", status: "sent" };
    }

    if (settings.provider === "brevo") {
      const apiKey = getDecryptedVaultSecret("BREVO_API_KEY");
      if (!apiKey) throw new Error("BREVO_API_KEY missing in Secrets Vault");
      const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: settings.fromName, email: settings.fromEmail },
          to: [{ email: input.to }],
          subject: input.subject,
          htmlContent: input.html,
          textContent: input.text,
          headers: { "List-Unsubscribe": `<${input.unsubscribeUrl}>` },
        }),
      });
      if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Brevo HTTP ${resp.status}: ${body.slice(0, 200)}`);
      }
      return { transport: "brevo", status: "sent" };
    }

    const smtpPass = getDecryptedVaultSecret("SMTP_PASS");
    if (!settings.smtpHost || !settings.smtpUser || !smtpPass) {
      throw new Error("SMTP credentials incomplete");
    }
    await sendViaSmtp({
      host: settings.smtpHost,
      port: settings.smtpPort || 587,
      secure: Boolean(settings.smtpSecure),
      user: settings.smtpUser,
      pass: smtpPass,
      from: settings.fromEmail,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      unsubscribeUrl: input.unsubscribeUrl,
    });
    return { transport: "smtp", status: "sent" };
  } catch (err) {
    return {
      transport: settings.provider,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}
