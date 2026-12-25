import * as assert from "node:assert";
import {
  type CommentStyles,
  type Content,
  findStyles,
  formatText,
  getDisplayWidth,
  renderComment,
} from "../comment";

const box = (width: number, border = "#"): { width: number; lines: Content[][] } => ({
  width,
  lines: [
    [{ type: "filler", text: border }],
    [
      { type: "segment", text: "#" },
      { type: "filler", text: " " },
      { type: "selection" },
      { type: "filler", text: " " },
      { type: "segment", text: "#" },
    ],
  ],
});

const renderLine = (line: Content[], text = "", width = 20) =>
  renderComment({ width, lines: [line] }, text);

suite("renderComment", () => {
  const singleLine: Content[] = [
    { type: "segment", text: "# " },
    { type: "selection" },
    { type: "segment", text: " " },
    { type: "filler", text: "-" },
  ];

  test("fills the line up to the width", () => {
    assert.strictEqual(renderLine(singleLine, "Title"), "# Title ------------");
  });

  test("leaves the fillers out when the text exactly fills the width", () => {
    assert.strictEqual(renderLine(singleLine, "x".repeat(17)), `# ${"x".repeat(17)}`);
    assert.strictEqual(renderLine(singleLine, "x".repeat(16)), `# ${"x".repeat(16)} -`);
  });

  test("rejects text that does not fit", () => {
    assert.throws(
      () => renderLine(singleLine, "x".repeat(18)),
      /too small \(20 columns, but the line needs 21\)/
    );
  });

  test("defaults to 80 columns", () => {
    const comment = renderComment({ lines: [[{ type: "filler", text: "#" }]] }, "");
    assert.strictEqual(comment, "#".repeat(80));
  });

  test("shares the space by weight and gives the leftover to the last filler", () => {
    const line: Content[] = [
      { type: "filler", text: "=", weight: 2 },
      { type: "filler", text: "-" },
    ];
    assert.strictEqual(renderLine(line, "", 9), "======---");
    assert.strictEqual(renderLine(line, "", 10), "======----");
  });

  test("cuts fillers of several characters and pads what is left", () => {
    assert.strictEqual(renderLine([{ type: "filler", text: "-*=" }], "", 8), "-*=-*=-*");
    const line: Content[] = [
      { type: "filler", text: "💾" },
      { type: "segment", text: "#" },
    ];
    assert.strictEqual(renderLine(line, "", 6), "💾💾 #");
  });

  test("pads with spaces when a filler has no text", () => {
    const line: Content[] = [{ type: "filler" }, { type: "segment", text: "#" }];
    assert.strictEqual(renderLine(line, "", 4), "   #");
  });

  test("leaves no whitespace at the end of a line", () => {
    const line: Content[] = [{ type: "segment", text: "/**/" }, { type: "filler", text: " " }];
    assert.strictEqual(renderLine(line), "/**/");
  });

  test("repeats the selection line for each line of text", () => {
    assert.strictEqual(
      renderComment(box(9), "one\r\n   two"),
      ["#########", "#  one  #", "#  two  #"].join("\n")
    );
  });

  test("indents every line but the first with the original characters", () => {
    assert.strictEqual(renderComment(box(9), "one", "\t "), "#########\n\t #  one  #");
  });

  test("subtracts the indentation, with tabs as wide as the editor shows them", () => {
    const template = { ...box(20), subtractIndentationWidth: true };
    const [border] = renderComment(template, "one", " \t\t", 4).split("\n");
    assert.strictEqual(border.length, 12);
  });

  test("aligns wide text", () => {
    for (const text of ["こんにちは", "❤️ x", "💾", "👨‍👩‍👧 é", "♥", "ＡＢ", "한국어", "🇵🇹"]) {
      const [, line] = renderComment(box(30), text).split("\n");
      assert.strictEqual(getDisplayWidth(line), 30, text);
      assert.ok(line.endsWith("#"), text);
    }
  });

  test("rejects a template without lines", () => {
    assert.throws(() => renderComment({ width: 80 }, ""), /at least one line/);
  });
});

suite("getDisplayWidth", () => {
  const widths: [string, number][] = [
    ["abc", 3],
    ["é", 1],
    ["e\u0301", 1],
    ["♥★✓─", 4],
    ["ｶﾅ", 2],
    ["かな", 4],
    ["カナ。", 6],
    ["中文", 4],
    ["ＡＢ", 4],
    ["💾", 2],
    ["✅", 2],
    ["❤️", 2],
    ["1️⃣", 2],
    ["👨‍👩‍👧", 2],
    ["🇵🇹", 2],
  ];
  for (const [text, width] of widths) {
    test(`${text} takes ${width}`, () => {
      assert.strictEqual(getDisplayWidth(text), width);
    });
  }
});

suite("formatText", () => {
  const text = "hello big WORLD";
  const formatted = {
    camel: "helloBigWorld",
    pascal: "HelloBigWorld",
    snake: "hello_big_world",
    kebab: "hello-big-world",
    upper: "HELLO BIG WORLD",
    lower: "hello big world",
    capitalize: "Hello Big World",
  } as const;
  for (const [format, expected] of Object.entries(formatted)) {
    test(format, () => {
      assert.strictEqual(formatText(text, format as keyof typeof formatted), expected);
      assert.strictEqual(formatText("", format as keyof typeof formatted), "");
    });
  }

  test("none", () => {
    assert.strictEqual(formatText(text), text);
  });

  test("words that are not in the Latin alphabet", () => {
    assert.strictEqual(formatText("привет мир", "camel"), "приветМир");
    assert.strictEqual(formatText("привет мир", "pascal"), "ПриветМир");
  });
});

suite("findStyles", () => {
  const styles: CommentStyles = {
    "/": { Single: { width: 1 }, Multi: { width: 2 } },
    "#": { Single: { width: 3 } },
  };
  const find = (commentStyles: CommentStyles, mapping: string | string[] | undefined) =>
    findStyles(commentStyles, mapping === undefined ? {} : { go: mapping }, "go").map(
      ({ section, name, template }) => `${section} ${name} ${template.width}`
    );

  test("one section", () => {
    assert.deepStrictEqual(find(styles, "#"), ["# Single 3"]);
  });

  test("several sections", () => {
    assert.deepStrictEqual(find(styles, ["#", "/"]), ["# Single 3", "/ Single 1", "/ Multi 2"]);
  });

  test("every section when the language is not mapped", () => {
    assert.deepStrictEqual(find(styles, undefined), ["/ Single 1", "/ Multi 2", "# Single 3"]);
  });

  test("hides styles and sections set to null", () => {
    const hidden = { ...styles, "/": { ...styles["/"], Single: null }, "#": null };
    assert.deepStrictEqual(find(hidden, undefined), ["/ Multi 2"]);
    assert.deepStrictEqual(find(hidden, ["/", "#"]), ["/ Multi 2"]);
  });

  test('"*" still means the "/" styles, plus those the user keeps under "*"', () => {
    assert.deepStrictEqual(find(styles, "*"), ["* Single 1", "* Multi 2"]);
    assert.deepStrictEqual(find({ ...styles, "*": { Mine: { width: 9 } } }, "*"), [
      "* Single 1",
      "* Multi 2",
      "* Mine 9",
    ]);
  });

  test("rejects a section that does not exist", () => {
    assert.throws(() => find(styles, ["/", "missing"]), /No styles found for key "missing"/);
  });
});
