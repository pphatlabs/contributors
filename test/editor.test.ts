import { describe, expect, it } from "vitest";
import { changeTo, colorText, enterText, formatText, withCard, withoutCard } from "../public/editor.js";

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

describe("cards in the README", () => {
	const text = "# Hi\n\nAbout\n\n- one\n- two";

	it("puts a card between two parts, with empty lines around it", () => {
		expect(withCard(text, "<A>", 2)).toBe("# Hi\n\n<A>\n\nAbout\n\n- one\n- two");
		expect(withCard(text, "<A>", 0)).toBe(`<A>\n\n${text}`);
		expect(withCard(text, "<A>", 6)).toBe(`${text}\n\n<A>`);
		expect(withCard("", "<A>", 0)).toBe("<A>");
	});

	it("puts cards in a row, and moves one that is there already", () => {
		const one = withCard(text, "<A>", 2);
		const two = withCard(one, "<B>", 3, true);
		expect(two).toBe("# Hi\n\n<A>\n<B>\n\nAbout\n\n- one\n- two");
		expect(withCard(two, "<A>", 4, true)).toBe("# Hi\n\n<B>\n<A>\n\nAbout\n\n- one\n- two");
		expect(withCard(two, "<A>", 10)).toBe("# Hi\n\n<B>\n\nAbout\n\n- one\n- two\n\n<A>");
		expect(withCard(one, "<A>", 3, true)).toBe(one);
	});

	it("takes a card out again, and leaves the rest as it was", () => {
		for (const line of [0, 2, 4, 6]) expect(withoutCard(withCard(text, "<A>", line), "<A>").trim()).toBe(text);
		// The big card is on several lines.
		const big = "<a>\n  <img>\n</a>";
		for (const line of [0, 2, 4, 6]) expect(withoutCard(withCard(text, big, line), big).trim()).toBe(text);
		expect(withCard(withCard(text, big, 2), big, 10)).toBe(`${text}\n\n${big}`);
		expect(withoutCard("a <A> b\n\n\nc", "<A>")).toBe("a  b\n\n\nc");
	});

	it("changes only what differs", () => {
		for (const [from, to] of [[text, withCard(text, "<A>", 2)], ["aa", "aaa"], ["aaa", "aa"], ["", "a"], ["a", "a"]] as const) {
			const edit = changeTo(from, to);
			expect(from.slice(0, edit.from) + edit.insert + from.slice(edit.to)).toBe(to);
		}
		expect(changeTo("one two", "one new two")).toMatchObject({ from: 4, to: 4, insert: "new " });
	});
});
