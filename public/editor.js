/** What the Markdown editor in readme.js does to the text. Nothing here touches the document, so that the tests can run it. */

/**
 * Put `insert` in place of what is between `from` and `to`, then select from `start` to `end`.
 * @typedef {{ from: number, to: number, insert: string, start: number, end: number }} Edit
 */

/** The buttons above the text, in groups, as GitHub has them. `key` goes with Ctrl or ⌘. @type {{ id: Format, name: string, icon: import("./dom.js").IconName, key?: string }[][]} */
export const FORMATS = [
  [{ id: "heading", name: "Heading", icon: "heading" }, { id: "bold", name: "Bold", icon: "bold", key: "b" }, { id: "italic", name: "Italic", icon: "italic", key: "i" }],
  [{ id: "quote", name: "Quote", icon: "quote" }, { id: "code", name: "Code", icon: "brackets", key: "e" }, { id: "link", name: "Link", icon: "link", key: "k" }],
  [{ id: "bullets", name: "Bulleted list", icon: "bullets" }, { id: "numbers", name: "Numbered list", icon: "numbers" }, { id: "tasks", name: "Task list", icon: "tasks" }],
];

/** @typedef {"bold" | "italic" | "code"} Mark */
/** @typedef {"heading" | "quote" | "bullets" | "numbers" | "tasks"} LineFormat */
/** @typedef {Mark | LineFormat | "link"} Format */

/** @type {Record<Mark, string>} */
const MARKS = { bold: "**", italic: "_", code: "`" };
/** What a line starts with, and what to write there. @type {Record<LineFormat, { has: RegExp, start: (index: number) => string }>} */
const STARTS = {
  heading: { has: /^#{1,6} +/, start: () => "### " },
  quote: { has: /^> ?/, start: () => "> " },
  bullets: { has: /^[-*+] +(?!\[[ x]\] )/i, start: () => "- " },
  numbers: { has: /^\d+[.)] +/, start: (index) => `${index + 1}. ` },
  tasks: { has: /^[-*+] +\[[ x]\] +/i, start: () => "- [ ] " },
};
/** One kind of list takes the place of another. */
const LIST = /^(?:[-*+] +\[[ x]\] +|[-*+] +|\d+[.)] +)/i;

/**
 * What a button does to the selection. Pressed again, it takes it back.
 * @param {Format} format
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {Edit}
 */
export function formatText(format, text, start, end) {
  if (format === "link") return linkText(text, start, end);
  if (format === "bold" || format === "italic" || format === "code") return markText(MARKS[format], text, start, end);
  return startLines(STARTS[format], text, start, end);
}

/** @param {string} text @param {number} start @param {number} end @returns {Edit} */
function linkText(text, start, end) {
  const chosen = text.slice(start, end);
  // An address becomes where the link goes, and anything else what it says.
  if (/^https?:\/\/\S+$/.test(chosen)) return { from: start, to: end, insert: `[](${chosen})`, start: start + 1, end: start + 1 };
  const at = start + chosen.length + 3;
  return { from: start, to: end, insert: `[${chosen}](url)`, start: chosen ? at : start + 1, end: chosen ? at + 3 : start + 1 };
}

/** @param {string} mark @param {string} text @param {number} start @param {number} end @returns {Edit} */
function markText(mark, text, start, end) {
  if (start === end) {
    // The word the cursor is in.
    start -= /[\p{L}\p{N}]*$/u.exec(text.slice(0, start))?.[0].length ?? 0;
    end += /^[\p{L}\p{N}]*/u.exec(text.slice(end))?.[0].length ?? 0;
  }
  const chosen = text.slice(start, end);
  const long = mark.length;
  if (mark === "`" && chosen.includes("\n")) return { from: start, to: end, insert: `\`\`\`\n${chosen}\n\`\`\``, start: start + 4, end: end + 4 };
  if (text.slice(0, start).endsWith(mark) && text.startsWith(mark, end)) return { from: start - long, to: end + long, insert: chosen, start: start - long, end: end - long };
  if (chosen.length >= 2 * long && chosen.startsWith(mark) && chosen.endsWith(mark)) return { from: start, to: end, insert: chosen.slice(long, -long), start, end: end - 2 * long };
  return { from: start, to: end, insert: mark + chosen + mark, start: start + long, end: end + long };
}

/** @param {{ has: RegExp, start: (index: number) => string }} format @param {string} text @param {number} start @param {number} end @returns {Edit} */
function startLines(format, text, start, end) {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  // A selection that ends at the start of a line doesn't take that line in.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const next = text.indexOf("\n", last);
  const to = next < 0 ? text.length : next;
  const lines = text.slice(from, to).split("\n");
  const filled = lines.filter((line) => line.trim());
  const undo = filled.length > 0 && filled.every((line) => format.has.test(line));
  const list = format !== STARTS.heading && format !== STARTS.quote;
  let index = 0;
  const insert = lines.map((line) => {
    if (undo) return line.replace(format.has, "");
    if (!line.trim() && lines.length > 1) return line;
    return format.start(index++) + line.replace(list ? LIST : format.has, "");
  }).join("\n");
  if (start !== end) return { from, to, insert, start: from, end: from + insert.length };
  const at = Math.max(from, start + insert.length - (to - from));
  return { from, to, insert, start: at, end: at };
}

/**
 * Enter in a list starts the next item, and on an empty item ends the list. Null where Enter does nothing special.
 * @param {string} text @param {number} start @param {number} end @returns {Edit | null}
 */
export function enterText(text, start, end) {
  if (start !== end) return null;
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const next = text.indexOf("\n", start);
  const to = next < 0 ? text.length : next;
  const item = /^( *)([-*+]|(\d{1,9})([.)]))( +)(\[[ x]\] +)?/i.exec(text.slice(from, to));
  if (!item || start < from + item[0].length) return null;
  if (!text.slice(from + item[0].length, to).trim()) return { from, to, insert: "", start: from, end: from };
  const insert = `\n${item[1]}${item[3] ? Number(item[3]) + 1 + item[4] : item[2]}${item[5]}${item[6] ? "[ ] " : ""}`;
  return { from: start, to: start, insert, start: start + insert.length, end: start + insert.length };
}

/** A piece of a line, and what it is, for its color. @typedef {[kind: "" | "title" | "sign" | "tag" | "name" | "value" | "strong" | "quiet", text: string]} Piece */

const PIECES = /(?<value>`[^`]+`)|(?<quiet><!--.*?-->)|(?<html><\/?[a-z][^<>]*>)|(?<label>!?\[[^\[\]]*\])(?<url>\([^()\s]*\))|(?<strong>\*\*[^*]+\*\*|__[^_]+__)|(?<bare>https?:\/\/[^\s<>()]+)/gi;
const HTML_PIECES = /(?<tag><\/?[a-z][\w-]*|\/?>)|(?<name>[a-z][\w:-]*)(?==)|(?<value>"[^"]*"|'[^']*')/gi;

/** The lines of a text, in pieces to color. All pieces together are the text again. @param {string} text @returns {Piece[][]} */
export function colorText(text) {
  let fence = "";
  return text.split("\n").map((line) => {
    const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark?.startsWith(fence) && line.trim() === mark) fence = "";
      return [["value", line]];
    }
    if (mark) {
      fence = mark;
      return [["value", line]];
    }
    if (/^ {0,3}#{1,6}(\s|$)/.test(line)) return [["title", line]];
    const start = /^\s*(?:(?:[-*+]|\d{1,9}[.)])(?:\s+\[[ x]\])?(?=\s|$)|>+)/i.exec(line)?.[0] ?? "";
    /** @type {Piece[]} */
    const pieces = start ? [["sign", start]] : [];
    split(line.slice(start.length), PIECES, pieces, (is, all) => {
      if (is.html) split(all, HTML_PIECES, pieces, (part, text) => pieces.push([part.tag ? "tag" : part.name ? "name" : "value", text]));
      else if (is.label) pieces.push(["name", is.label], ["value", is.url]);
      else pieces.push([is.strong ? "strong" : is.quiet ? "quiet" : "value", all]);
    });
    return pieces;
  });
}

/** @param {string} text @param {RegExp} parts @param {Piece[]} pieces @param {(groups: Record<string, string>, all: string) => void} add */
function split(text, parts, pieces, add) {
  let end = 0;
  for (const match of text.matchAll(parts)) {
    if (match.index > end) pieces.push(["", text.slice(end, match.index)]);
    add(/** @type {Record<string, string>} */ (match.groups), match[0]);
    end = match.index + match[0].length;
  }
  if (end < text.length) pieces.push(["", text.slice(end)]);
}

/** The text without a card, and without the empty line that would be left double. @param {string} text @param {string} card */
export function withoutCard(text, card) {
  /** @type {string[]} */
  const kept = [];
  let gone = false;
  // The big card is on several lines. As one character, it is on one, like the others.
  for (const line of text.replaceAll(card, "\0").split("\n")) {
    const rest = line.replaceAll("\0", "");
    if (rest !== line && !rest.trim()) {
      gone = true;
      continue;
    }
    if (!(gone && !line.trim() && !kept.at(-1)?.trim())) kept.push(rest);
    gone = false;
  }
  return kept.join("\n");
}

/**
 * The text with a card before a line, as a block of its own, or right after the cards above it to stand in their row.
 * If it was somewhere else, it moves.
 * @param {string} text @param {string} card @param {number} line @param {boolean} [join]
 */
export function withCard(text, card, line, join = false) {
  const lines = text.split("\n");
  const before = withoutCard(lines.slice(0, line).join("\n"), card);
  const after = withoutCard(lines.slice(line).join("\n"), card);
  if (join) return [before, card, after].filter((part, i) => i === 1 || part).join("\n");
  return [before.replace(/\s+$/, ""), card, after.replace(/^(?:[ \t]*\n)+/, "")].filter((part) => part.trim()).join("\n\n");
}

/** What to change to get from one text to the other, with the cursor after it. @param {string} text @param {string} next @returns {Edit} */
export function changeTo(text, next) {
  const most = Math.min(text.length, next.length);
  let from = 0;
  while (from < most && text[from] === next[from]) from++;
  let same = 0;
  while (same < most - from && text[text.length - 1 - same] === next[next.length - 1 - same]) same++;
  const end = next.length - same;
  return { from, to: text.length - same, insert: next.slice(from, end), start: end, end };
}
