import { assertPublicHttpsUrl } from "./ssrfGuard";

export interface ParsedOpmlEntry {
  title: string;
  xmlUrl: string;
  category: string;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function readAttr(tagAttrs: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = re.exec(tagAttrs);
  if (!match) return null;
  return decodeXmlEntities((match[1] ?? match[2] ?? "").trim());
}

export function parseAndValidateOpml(
  opmlXml: string,
  defaultCategory = "opml-pack"
): ParsedOpmlEntry[] {
  const entries: ParsedOpmlEntry[] = [];
  const seenUrls = new Set<string>();
  const outlineRegex = /<outline\b([^>]*?)\/?>/gi;

  let match: RegExpExecArray | null;
  while ((match = outlineRegex.exec(opmlXml)) !== null) {
    const attrs = match[1] || "";
    const rawXmlUrl = readAttr(attrs, "xmlUrl") || readAttr(attrs, "url");
    if (!rawXmlUrl) continue;

    // Strict SSRF validation on every imported OPML URL
    const safeUrl = assertPublicHttpsUrl(rawXmlUrl, { label: "OPML Feed URL" });
    if (seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);

    const title =
      readAttr(attrs, "title") ||
      readAttr(attrs, "text") ||
      new URL(safeUrl).hostname;
    const category = readAttr(attrs, "category") || defaultCategory;

    entries.push({
      title: title.slice(0, 120),
      xmlUrl: safeUrl,
      category: category.slice(0, 80),
    });
  }

  if (entries.length === 0) {
    throw new Error("OPML_EMPTY:No <outline xmlUrl=\"...\"> entries found in OPML payload.");
  }

  return entries;
}
