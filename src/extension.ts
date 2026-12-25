import * as vscode from "vscode";
import {
  type CommentStyles,
  findStyles,
  hasSelection,
  type LanguageMapping,
  renderComment,
  type Style,
} from "./comment";

interface Target {
  readonly range: vscode.Range;
  readonly text: string;
  readonly indentation: string;
  readonly isBeforeCode: boolean;
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(
      "commentHeaderGenerator.wrapComment",
      async () => {
        try {
          await wrapComment();
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          vscode.window.showErrorMessage(`Failed to create comment: ${message}`);
        }
      }
    )
  );
}

async function wrapComment(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    throw new Error("No active editor found");
  }

  const { document, selections } = editor;
  const config = vscode.workspace.getConfiguration("commentHeaderGenerator");
  const style = await pickStyle(
    findStyles(
      config.get<CommentStyles>("commentStyles", {}),
      config.get<LanguageMapping>("languageMapping", {}),
      document.languageId
    )
  );
  if (!style) {
    return;
  }

  const targets = selections.map((selection) => getTarget(document, selection));
  let typedText: string | undefined = "";
  if (hasSelection(style.template) && targets.some(({ text }) => !text)) {
    typedText = await vscode.window.showInputBox({
      placeHolder: "Enter comment text (or leave empty for a blank comment)",
      prompt: "No text is selected. Enter the text for your comment.",
    });
    if (typedText === undefined) {
      return;
    }
  }

  const edits = targets.map(({ range, text, indentation, isBeforeCode }) => {
    const comment = renderComment(
      style.template,
      text || typedText,
      indentation,
      Number(editor.options.tabSize)
    );
    return {
      range,
      text: isBeforeCode ? `${comment}\n${indentation}` : comment,
    };
  });
  const isApplied = await editor.edit((builder) => {
    edits.forEach(({ range, text }) => builder.replace(range, text));
  });
  if (!isApplied) {
    throw new Error("The document could not be edited");
  }
}

async function pickStyle(styles: Style[]): Promise<Style | undefined> {
  if (styles.length === 0) {
    throw new Error("No comment styles are available for this language");
  }
  if (styles.length === 1) {
    return styles[0];
  }

  const hasManySections = new Set(styles.map(({ section }) => section)).size > 1;
  const picked = await vscode.window.showQuickPick(
    styles.map((style) => ({
      label: style.name,
      description: hasManySections ? style.section : undefined,
      style,
    })),
    { placeHolder: "Choose a comment style", matchOnDescription: true }
  );
  return picked?.style;
}

function getTarget(
  document: vscode.TextDocument,
  selection: vscode.Selection
): Target {
  const selectedText = document.getText(selection);
  const text = selectedText.trim();

  if (text) {
    const offset = document.offsetAt(selection.start);
    const start = document.positionAt(offset + selectedText.indexOf(text));
    const trailingLines = selectedText.search(/\r?\n\s*$/);
    const end =
      trailingLines === -1
        ? selection.end
        : document.positionAt(offset + trailingLines);
    return {
      range: new vscode.Range(start, end),
      text,
      indentation: getIndentation(document.lineAt(start)),
      isBeforeCode: false,
    };
  }

  const line = document.lineAt(selection.start);
  const indentation = getIndentation(line);
  const isBeforeCode =
    line.text.slice(selection.start.character).trim() !== "";
  let position = selection.start;
  if (isBeforeCode) {
    position = position.with({ character: indentation.length });
  } else if (line.isEmptyOrWhitespace) {
    position = line.range.end;
  }
  return {
    range: new vscode.Range(position, position),
    text,
    indentation,
    isBeforeCode,
  };
}

function getIndentation(line: vscode.TextLine): string {
  return line.text.slice(0, line.firstNonWhitespaceCharacterIndex);
}
