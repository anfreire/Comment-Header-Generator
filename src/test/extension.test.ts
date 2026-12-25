import * as assert from "node:assert";
import * as vscode from "vscode";
import type { CommentStyles, LanguageMapping } from "../comment";

const DASH = "-";
const single = (prefix: string, text = "Title") =>
  `${prefix} ${text} `.padEnd(80, DASH);

const MULTI_LINE: Record<string, string> = {
  "/": [
    `/${"*".repeat(78)}`,
    ` *${" ".repeat(35)}Title${" ".repeat(36)}*`,
    ` ${"*".repeat(78)}/`,
  ].join("\n"),
  "#": [
    "#".repeat(80),
    `#${" ".repeat(36)}Title${" ".repeat(37)}#`,
    "#".repeat(80),
  ].join("\n"),
  "-": [
    "-".repeat(80),
    `-- ${" ".repeat(35)}Title${" ".repeat(35)}--`,
    "-".repeat(80),
  ].join("\n"),
};
const SINGLE_LINE: Record<string, string> = {
  "/": single("//"),
  "#": single("#"),
  "-": single("--"),
};

interface Run {
  content: string;
  language?: string;
  selections: [number, number, number, number][];
  pick?: string;
  input?: string;
  options?: vscode.TextEditorOptions;
  eol?: vscode.EndOfLine;
}

interface Result {
  text: string;
  offered: string[];
  errors: string[];
  prompts: number;
}

const { showQuickPick, showInputBox, showErrorMessage } = vscode.window;
const configuration = () => vscode.workspace.getConfiguration("commentHeaderGenerator");

async function run({ content, language = "python", selections, pick, input, options, eol }: Run): Promise<Result> {
  const result: Result = { text: "", offered: [], errors: [], prompts: 0 };
  Object.assign(vscode.window, {
    showQuickPick: async (items: vscode.QuickPickItem[]) => {
      const names = items.map((item) =>
        item.description ? `${item.description} ${item.label}` : item.label
      );
      result.offered = names;
      return pick === undefined ? undefined : items[names.indexOf(pick)];
    },
    showInputBox: async () => {
      result.prompts++;
      return input;
    },
    showErrorMessage: async (message: string) => {
      result.errors.push(message);
    },
  });

  const document = await vscode.workspace.openTextDocument({ content, language });
  assert.strictEqual(document.languageId, language);
  const editor = await vscode.window.showTextDocument(document);
  assert.strictEqual(vscode.window.activeTextEditor, editor);
  editor.options = { insertSpaces: true, tabSize: 4, ...options };
  if (eol) {
    await editor.edit((builder) => builder.setEndOfLine(eol));
  }
  editor.selections = selections.map((selection) => new vscode.Selection(...selection));
  await vscode.commands.executeCommand("commentHeaderGenerator.wrapComment");
  result.text = document.getText();
  return result;
}

async function configure(settings: {
  commentStyles?: CommentStyles;
  languageMapping?: LanguageMapping;
}): Promise<void> {
  for (const key of ["commentStyles", "languageMapping"] as const) {
    await configuration().update(key, settings[key], vscode.ConfigurationTarget.Global);
  }
}

const TITLE: Run = { content: "Title", selections: [[0, 0, 0, 5]] };
const PLAIN = {
  width: 12,
  lines: [
    [
      { type: "segment", text: "# " },
      { type: "selection" },
      { type: "filler", text: "=" },
    ],
  ],
} as const;

teardown(async () => {
  Object.assign(vscode.window, { showQuickPick, showInputBox, showErrorMessage });
  await configure({});
});

suite("Default settings", () => {
  const mapping = configuration().inspect<LanguageMapping>("languageMapping")?.defaultValue ?? {};

  test("map 20 languages", () => {
    assert.strictEqual(Object.keys(mapping).length, 20);
  });

  for (const [language, sections] of Object.entries(mapping)) {
    for (const section of [sections].flat()) {
      const prefix = Array.isArray(sections) ? `${section} ` : "";
      test(`${language} with ${section}`, async () => {
        for (const [name, expected] of [
          ["Single Line", SINGLE_LINE[section]],
          ["Multi Line", MULTI_LINE[section]],
        ]) {
          const { text, errors } = await run({ ...TITLE, language, pick: prefix + name });
          assert.deepStrictEqual(errors, []);
          assert.strictEqual(text, expected);
        }
      });
    }
  }

  test("offer every style, in one list, to other languages", async () => {
    const { text, offered } = await run({ ...TITLE, language: "typescriptreact", pick: "/ Single Line" });
    assert.deepStrictEqual(offered, [
      "/ Single Line",
      "/ Multi Line",
      "# Single Line",
      "# Multi Line",
      "- Single Line",
      "- Multi Line",
    ]);
    assert.strictEqual(text, SINGLE_LINE["/"]);
  });
});

suite("Custom settings", () => {
  test("a style is used without asking when it is the only one", async () => {
    await configure({ commentStyles: { mine: { Plain: PLAIN } }, languageMapping: { python: "mine" } });
    const { text, offered } = await run(TITLE);
    assert.deepStrictEqual(offered, []);
    assert.strictEqual(text, "# Title=====");
  });

  test("styles are added to the built-in ones and override those with the same name", async () => {
    await configure({ commentStyles: { "/": { "Single Line": { width: 20 }, Plain: PLAIN } } });
    const { text, offered } = await run({ ...TITLE, language: "go", pick: "Single Line" });
    assert.deepStrictEqual(offered, ["Single Line", "Multi Line", "Plain"]);
    assert.strictEqual(text, "// Title -----------");
  });

  test("null hides a built-in style", async () => {
    await configure({ commentStyles: { "#": { "Single Line": null } } });
    const { text, offered } = await run(TITLE);
    assert.deepStrictEqual(offered, []);
    assert.strictEqual(text, MULTI_LINE["#"]);
  });

  test('"*" from old settings still works', async () => {
    await configure({ commentStyles: { "*": { Plain: PLAIN } }, languageMapping: { go: "*" } });
    const { text, offered } = await run({ ...TITLE, language: "go", pick: "Single Line" });
    assert.deepStrictEqual(offered, ["Single Line", "Multi Line", "Plain"]);
    assert.strictEqual(text, SINGLE_LINE["/"]);
  });

  test("a language can be mapped to a section that does not exist", async () => {
    await configure({ languageMapping: { python: "missing" } });
    const { text, errors } = await run(TITLE);
    assert.deepStrictEqual(errors, ['Failed to create comment: No styles found for key "missing"']);
    assert.strictEqual(text, "Title");
  });

  test("the schema accepts every language identifier", () => {
    const { packageJSON } = vscode.extensions.getExtension("anfreire.commentHeaderGenerator")!;
    const schema =
      packageJSON.contributes.configuration.properties["commentHeaderGenerator.languageMapping"];
    assert.strictEqual(schema.patternProperties, undefined);
    assert.ok(schema.additionalProperties.anyOf);
  });
});

suite("Selections", () => {
  const pick = "Single Line";

  test("a whole line keeps its line break", async () => {
    const { text } = await run({ content: "Title\nfoo()", selections: [[0, 0, 1, 0]], pick });
    assert.strictEqual(text, `${SINGLE_LINE["#"]}\nfoo()`);
  });

  test("an indented line keeps its indentation", async () => {
    const { text } = await run({
      content: "if x:\n    Title  \n    foo()",
      selections: [[1, 0, 2, 0]],
      pick: "Multi Line",
    });
    const comment = MULTI_LINE["#"].split("\n").map((line) => `    ${line}`);
    assert.strictEqual(text, ["if x:", ...comment, "    foo()"].join("\n"));
  });

  test("tabs are kept", async () => {
    const { text } = await run({
      content: "\t\tTitle",
      language: "go",
      selections: [[0, 2, 0, 7]],
      pick: "Multi Line",
      options: { insertSpaces: false },
    });
    assert.strictEqual(text, MULTI_LINE["/"].replace(/^/gm, "\t\t"));
  });

  test("each selected line becomes a line of the comment, with the document's line breaks", async () => {
    const { text } = await run({
      content: "one\ntwo\nthree",
      selections: [[0, 0, 1, 3]],
      pick,
      eol: vscode.EndOfLine.CRLF,
    });
    assert.strictEqual(text, `${single("#", "one")}\r\n${single("#", "two")}\r\nthree`);
  });

  test("several selections are all wrapped in one undo step", async () => {
    const content = "one\nfoo()\ntwo";
    const { text } = await run({ content, selections: [[0, 0, 0, 3], [2, 0, 2, 3]], pick });
    assert.strictEqual(text, `${single("#", "one")}\nfoo()\n${single("#", "two")}`);
    await vscode.commands.executeCommand("undo");
    assert.strictEqual(vscode.window.activeTextEditor?.document.getText(), content);
  });

  test("text that does not fit changes nothing", async () => {
    const content = "x".repeat(78);
    const { text, errors } = await run({ content, selections: [[0, 0, 0, 78]], pick });
    assert.strictEqual(errors.length, 1);
    assert.strictEqual(text, content);
  });
});

suite("Cursor without a selection", () => {
  const typed = { pick: "Single Line", input: "Title" };

  test("inserts on an empty line", async () => {
    const { text, prompts } = await run({ content: "a\n\nb", selections: [[1, 0, 1, 0]], ...typed });
    assert.strictEqual(prompts, 1);
    assert.strictEqual(text, `a\n${SINGLE_LINE["#"]}\nb`);
  });

  test("uses all the indentation of a blank line", async () => {
    const { text } = await run({ content: "    ", selections: [[0, 2, 0, 2]], ...typed, pick: "Multi Line" });
    assert.strictEqual(text, MULTI_LINE["#"].replace(/^/gm, "    "));
  });

  test("inserts above the line when there is code after the cursor", async () => {
    for (const character of [0, 4, 6]) {
      const { text } = await run({ content: "    foo()", selections: [[0, character, 0, character]], ...typed });
      assert.strictEqual(text, `    ${SINGLE_LINE["#"]}\n    foo()`);
    }
  });

  test("inserts after the code at the end of a line", async () => {
    const { text } = await run({ content: "foo() ", selections: [[0, 6, 0, 6]], ...typed });
    assert.strictEqual(text, `foo() ${SINGLE_LINE["#"]}`);
  });

  test("accepts an empty text", async () => {
    const { text } = await run({ content: "", selections: [[0, 0, 0, 0]], pick: "Single Line", input: "" });
    assert.strictEqual(text, `#  ${DASH.repeat(77)}`);
  });

  test("does nothing when a prompt is cancelled", async () => {
    const cursor: Run = { content: "a", selections: [[0, 0, 0, 0]] };
    for (const answers of [{}, { pick: "Single Line" }]) {
      const { text, errors } = await run({ ...cursor, ...answers });
      assert.deepStrictEqual([text, errors], ["a", []]);
    }
  });

  test("does not ask for text that the style does not use", async () => {
    await configure({ commentStyles: { "#": { Rule: { width: 5, lines: [[{ type: "filler", text: "#" }]] } } } });
    const { text, prompts } = await run({ content: "", selections: [[0, 0, 0, 0]], pick: "Rule" });
    assert.strictEqual(prompts, 0);
    assert.strictEqual(text, "#####");
  });
});
