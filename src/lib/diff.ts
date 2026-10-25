type DiffPart = {
  type: "unchanged" | "added" | "removed";
  text: string;
};

// guards the O(n·m) LCS table against huge selections
const MAX_DIFF_CELLS = 4_000_000;
const MARKDOWN_SPECIAL_CHARS = /[\\`*_{}[\]()#+\-.!|~<>]/g;
const COMBINING_STROKE = "̶";

// selections from some apps carry invisible format characters that would make every word look changed
const tokenize = (text: string) => {
  return text
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .split(/(\s+)/)
    .filter((token) => token !== "");
};

const pushPart = (parts: DiffPart[], type: DiffPart["type"], text: string) => {
  const lastPart = parts[parts.length - 1];
  if (lastPart?.type === type) {
    lastPart.text += text;
    return;
  }

  parts.push({ type, text });
};

const diffTokens = (before: string[], after: string[]) => {
  const lengths = Array.from({ length: before.length + 1 }, () => new Uint32Array(after.length + 1));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      lengths[i][j] =
        before[i] === after[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      pushPart(parts, "unchanged", before[i]);
      i++;
      j++;
    } else if (j < after.length && (i === before.length || lengths[i][j + 1] >= lengths[i + 1][j])) {
      pushPart(parts, "added", after[j]);
      j++;
    } else {
      pushPart(parts, "removed", before[i]);
      i++;
    }
  }

  return parts;
};

export const escapeMarkdown = (text: string) => {
  return text.replace(MARKDOWN_SPECIAL_CHARS, "\\$&").replace(/\n/g, "  \n");
};

// a code span is the only inline highlight Raycast markdown has; it strips HTML, so no colored text
const highlight = (text: string) => {
  return text
    .split("\n")
    .map((line) => {
      const [, leading, core, trailing] = line.match(/^(\s*)(.*?)(\s*)$/) ?? ["", "", line, ""];
      if (!core) {
        return line;
      }

      const longestBacktickRun = Math.max(0, ...(core.match(/`+/g) ?? []).map((run) => run.length));
      const fence = "`".repeat(longestBacktickRun + 1);
      const padding = core.startsWith("`") || core.endsWith("`") ? " " : "";

      return `${leading}${fence}${padding}${core}${padding}${fence}${trailing}`;
    })
    .join("  \n");
};

const strikeThrough = (text: string) => {
  return [...text.replace(/\s+/g, " ")]
    .map((char) => (char === " " ? char : escapeMarkdown(char) + COMBINING_STROKE))
    .join("");
};

const isNextToAddition = (parts: DiffPart[], index: number) => {
  return parts[index - 1]?.type === "added" || parts[index + 1]?.type === "added";
};

export const renderDiffMarkdown = (original: string, corrected: string) => {
  const before = tokenize(original);
  const after = tokenize(corrected);
  if (before.length * after.length > MAX_DIFF_CELLS) {
    return escapeMarkdown(corrected);
  }

  const parts = diffTokens(before, after);

  return parts
    .map((part, index) => {
      if (part.type === "unchanged") {
        return escapeMarkdown(part.text);
      }
      if (part.type === "added") {
        return highlight(part.text);
      }

      return isNextToAddition(parts, index) ? "" : strikeThrough(part.text);
    })
    .join("");
};
