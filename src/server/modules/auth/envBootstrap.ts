import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const REQUIRED_KEYS = ["SESSION_SECRET", "VAULT_MASTER_KEY"] as const;

export function bootstrapEnvSecrets(envFilePath?: string): {
  generatedKeys: string[];
} {
  const targetPath = envFilePath || path.join(process.cwd(), ".env");
  const existingContent = fs.existsSync(targetPath)
    ? fs.readFileSync(targetPath, "utf8")
    : "";

  const parsedFromFile = new Map<string, string>();
  for (const rawLine of existingContent.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (val) parsedFromFile.set(key, val);
  }

  const linesToAppend: string[] = [];
  const generatedKeys: string[] = [];

  for (const key of REQUIRED_KEYS) {
    const fromEnv = process.env[key]?.trim();
    if (fromEnv) continue;

    const fromFile = parsedFromFile.get(key);
    if (fromFile) {
      process.env[key] = fromFile;
      continue;
    }

    const secret = crypto.randomBytes(32).toString("hex");
    process.env[key] = secret;
    linesToAppend.push(`${key}="${secret}"`);
    generatedKeys.push(key);
  }

  if (linesToAppend.length > 0) {
    const needsLeadingNewline =
      existingContent.length > 0 && !existingContent.endsWith("\n");
    const block =
      (needsLeadingNewline ? "\n" : "") + linesToAppend.join("\n") + "\n";
    fs.appendFileSync(targetPath, block, "utf8");
  }

  return { generatedKeys };
}
