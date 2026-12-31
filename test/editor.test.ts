import { describe, expect, it } from "vitest";
import { colorText, enterText, formatText } from "../public/editor.js";

/** A text with its selection between "[[" and "]]", or its cursor at "|". */
const read = (marked: string): [string, number, number] => {
	if (marked.includes("|")) return [marked.replace("|", ""), marked.indexOf("|"), marked.indexOf("|")];
	return [marked.replace("[[", "").replace("]]", ""), marked.indexOf("[["), marked.indexOf("]]") - 2];
};
const write = (text: string, edit: ReturnType<typeof enterText>) => {
	if (!edit) return null;
	const after = text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
	if (edit.start === edit.end) return `${after.slice(0, edit.start)}|${after.slice(edit.start)}`;
	return `${after.slice(0, edit.start)}[[${after.slice(edit.start, edit.end)}]]${after.slice(edit.end)}`;
};
const press = (format: Parameters<typeof formatText>[0], marked: string) => {
	const [text, start, end] = read(marked);
	return write(text, formatText(format, text, start, end));
};
const enter = (marked: string) => {
	const [text, start, end] = read(marked);
	return write(text, enterText(text, start, end));
};

describe("the README editor", () => {
	it("marks a selection or the word at the cursor, and takes it back", () => {
		expect(press("bold", "a [[b c]] d")).toBe("a **[[b c]]** d");
		expect(press("bold", "a **[[b c]]** d")).toBe("a [[b c]] d");
		expect(press("bold", "a [[**b**]]")).toBe("a [[b]]");
		expect(press("italic", "one tw|o")).toBe("one _[[two]]_");
		expect(press("bold", "|")).toBe("**|**");
		expect(press("bold", "****".replace("****", "**|**"))).toBe("|");
		expect(press("code", "[[a]]")).toBe("`[[a]]`");
		expect(press("code", "[[a\nb]]")).toBe("```\n[[a\nb]]\n```");
	});

	it("makes links", () => {
		expect(press("link", "a [[b]]")).toBe("a [b]([[url]])");
		expect(press("link", "[[https://a.dev]]")).toBe("[|](https://a.dev)");
		expect(press("link", "a |")).toBe("a [|](url)");
	});

	it("starts every line of the selection, and takes it back", () => {
		expect(press("heading", "a\nb|c\nd")).toBe("a\n### b|c\nd");
		expect(press("heading", "# a|")).toBe("a|");
		expect(press("quote", "[[a\n\nb]]")).toBe("[[> a\n\n> b]]");
		expect(press("numbers", "[[- a\n- [ ] b]]\nc")).toBe("[[1. a\n2. b]]\nc");
		expect(press("tasks", "[[a\nb\n]]c")).toBe("[[- [ ] a\n- [ ] b]]\nc");
		expect(press("tasks", "- [x] a|")).toBe("a|");
		expect(press("bullets", "- [x] a|")).toBe("- a|");
		expect(press("bullets", "|")).toBe("- |");
	});

	it("goes on with a list on Enter, and ends it on an empty item", () => {
		expect(enter("- a|b")).toBe("- a\n- |b");
		expect(enter("  9. a|\nz")).toBe("  9. a\n  10. |\nz");
		expect(enter("- [x] a|")).toBe("- [x] a\n- [ ] |");
		expect(enter("- a\n- |\nb")).toBe("- a\n|\nb");
		for (const usual of ["a|", "|- a", "- [[a]]", "-a|", "**a**|", ""]) expect(enter(usual || "|")).toBeNull();
	});

	it("colors the text without changing it", () => {
		const text = '# Hi\n\n- **a** [b](https://c.dev)\n<img alt="d">\n```js\n# e\n```\n<!-- f -->g';
		const lines = colorText(text);
		expect(lines.map((line) => line.map(([, part]) => part).join("")).join("\n")).toBe(text);
		expect(lines).toEqual([
			[["title", "# Hi"]],
			[],
			[["sign", "-"], ["", " "], ["strong", "**a**"], ["", " "], ["name", "[b]"], ["value", "(https://c.dev)"]],
			[["tag", "<img"], ["", " "], ["name", "alt"], ["", "="], ["value", '"d"'], ["tag", ">"]],
			[["value", "```js"]],
			[["value", "# e"]],
			[["value", "```"]],
			[["quiet", "<!-- f -->"], ["", "g"]],
		]);
	});
});
