import mammoth from "mammoth";

export type DocxTextResult = {
  text: string;
  messages: Array<{ type: "warning" | "error"; message: string }>;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  bull: "•",
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

function stripInlineTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .trim();
}

/**
 * Convert mammoth HTML output into structured plain text while preserving
 * headings, unordered/ordered lists, and paragraphs.
 */
export function htmlToStructuredText(html: string): string {
  const blocks: string[] = [];

  // Process top-level/sequential block elements while preserving list types
  const normalized = html
    .replace(/\r\n?/g, "\n")
    // Convert <ol>...</ol> into numbered lines before stripping
    .replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_match, inner: string) => {
      let index = 1;
      const items = inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_li, liBody: string) => {
        const text = stripInlineTags(liBody).replace(/\n+/g, " ");
        const line = text ? `${index}. ${text}` : "";
        index += 1;
        return line ? `\n<p>${line}</p>\n` : "";
      });
      return items;
    })
    // Convert <ul>...</ul> into bullet lines
    .replace(/<ul\b[^>]*>([\s\S]*?)<\/ul>/gi, (_match, inner: string) => {
      return inner.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_li, liBody: string) => {
        const text = stripInlineTags(liBody).replace(/\n+/g, " ");
        return text ? `\n<p>• ${text}</p>\n` : "";
      });
    });

  // Extract headings, paragraphs, and table rows in document order
  const blockRegex = /<(h[1-6]|p|tr)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null = blockRegex.exec(normalized);

  while (match !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === "tr") {
      const cells: string[] = [];
      const cellRegex = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cellMatch: RegExpExecArray | null = cellRegex.exec(inner);
      while (cellMatch !== null) {
        const cellText = stripInlineTags(cellMatch[1]).replace(/\n+/g, " ");
        if (cellText) cells.push(cellText);
        cellMatch = cellRegex.exec(inner);
      }
      if (cells.length > 0) {
        blocks.push(cells.join(" | "));
      }
    } else if (tag.startsWith("h")) {
      const text = stripInlineTags(inner).replace(/\n+/g, " ");
      if (text) {
        blocks.push(text);
      }
    } else {
      const text = stripInlineTags(inner);
      if (text) {
        blocks.push(text);
      }
    }

    match = blockRegex.exec(normalized);
  }

  if (blocks.length === 0) {
    const fallback = stripInlineTags(normalized);
    return fallback;
  }

  return blocks.join("\n");
}

/**
 * Extract text from a DOCX file via mammoth, preserving headings and lists.
 */
export async function extractDocxText(
  data: ArrayBuffer | Uint8Array
): Promise<DocxTextResult> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const input =
    typeof window === "undefined" && typeof Buffer !== "undefined"
      ? { buffer: Buffer.from(bytes) }
      : {
          arrayBuffer: bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ) as ArrayBuffer,
        };

  const result = await mammoth.convertToHtml(input);
  const text = htmlToStructuredText(result.value);

  return {
    text,
    messages: result.messages.map((m) => ({
      type: m.type,
      message: m.message,
    })),
  };
}
