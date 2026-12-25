export type Format =
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "upper"
  | "lower"
  | "capitalize";

export type Content =
  | { readonly type: "segment"; readonly text?: string }
  | { readonly type: "selection"; readonly format?: Format }
  | { readonly type: "filler"; readonly text?: string; readonly weight?: number };

export interface Template {
  readonly width?: number;
  readonly subtractIndentationWidth?: boolean;
  readonly lines?: readonly (readonly Content[])[];
}

type Section = Readonly<Record<string, Template | null>>;

export type CommentStyles = Readonly<Record<string, Section | null>>;

export type LanguageMapping = Readonly<Record<string, string | string[]>>;

export interface Style {
  readonly section: string;
  readonly name: string;
  readonly template: Template;
}

const DEFAULT_WIDTH = 80;

const WIDE_GRAPHEME =
  /^(?:\p{Emoji_Presentation}|[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uA960-\uA97C\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6B\uFF01-\uFF60\uFFE0-\uFFE6\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{1FA70}-\u{1FAFF}\u{20000}-\u{3FFFD}])|\uFE0F/u;

const ZERO_WIDTH_CHARACTERS = /[\p{Mn}\p{Me}\p{Cf}]/gu;

const segmenter = new Intl.Segmenter();

export function findStyles(
  commentStyles: CommentStyles,
  languageMapping: LanguageMapping,
  languageId: string
): Style[] {
  const mapped = languageMapping[languageId];
  const sections =
    mapped === undefined
      ? Object.entries(commentStyles)
      : [mapped]
          .flat()
          .map((key) => [key, getSection(commentStyles, key)] as const);

  return sections.flatMap(([section, styles]) =>
    Object.entries(styles ?? {}).flatMap(([name, template]) =>
      template ? [{ section, name, template }] : []
    )
  );
}

function getSection(commentStyles: CommentStyles, key: string): Section | null {
  // "*" was the identifier of the "/" styles up to 1.0.3, and settings still use it.
  const section =
    key === "*"
      ? { ...commentStyles["/"], ...commentStyles["*"] }
      : commentStyles[key];

  if (section === undefined) {
    throw new Error(`No styles found for key "${key}"`);
  }
  return section;
}

export function hasSelection(template: Template): boolean {
  return !!template.lines?.some(isSelectionLine);
}

function isSelectionLine(line: readonly Content[]): boolean {
  return line.some((content) => content.type === "selection");
}

export function renderComment(
  { width = DEFAULT_WIDTH, subtractIndentationWidth, lines }: Template,
  text: string,
  indentation = "",
  tabSize = 4
): string {
  if (!lines?.length) {
    throw new Error("Template must have at least one line");
  }

  const lineWidth = subtractIndentationWidth
    ? width - getIndentationWidth(indentation, tabSize)
    : width;
  const textLines = text.split("\n").map((line) => line.trim());

  return lines
    .flatMap((line) =>
      isSelectionLine(line)
        ? textLines.map((textLine) => renderLine(line, textLine, lineWidth))
        : [renderLine(line, "", lineWidth)]
    )
    .map((line, index) => (index > 0 && line ? indentation + line : line))
    .join("\n");
}

function renderLine(
  line: readonly Content[],
  text: string,
  width: number
): string {
  const parts = line.map((content) => {
    switch (content.type) {
      case "segment":
        return content.text ?? "";
      case "selection":
        return formatText(text, content.format);
      case "filler":
        return { text: content.text ?? "", weight: content.weight || 1 };
      default:
        return "";
    }
  });
  const fillers = parts.filter((part) => typeof part === "object");
  const totalWeight = fillers.reduce((sum, { weight }) => sum + weight, 0);
  const usedWidth = parts.reduce(
    (sum, part) => sum + (typeof part === "string" ? getDisplayWidth(part) : 0),
    0
  );
  const missingWidth = width - usedWidth;
  if (missingWidth < 0) {
    throw new Error(
      `Comment width is too small (${width} columns, but the line needs ${usedWidth})`
    );
  }

  let remainingFillers = fillers.length;
  let remainingWidth = missingWidth;
  return parts
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }
      remainingFillers--;
      const fillerWidth =
        remainingFillers === 0
          ? remainingWidth
          : Math.floor((missingWidth * part.weight) / totalWeight);
      remainingWidth -= fillerWidth;
      return fill(part.text, fillerWidth);
    })
    .join("")
    .trimEnd();
}

function fill(text: string, width: number): string {
  const textWidth = getDisplayWidth(text);
  if (textWidth === 0) {
    return " ".repeat(width);
  }

  let result = text.repeat(Math.floor(width / textWidth));
  let missingWidth = width % textWidth;
  for (const grapheme of getGraphemes(text)) {
    const graphemeWidth = getDisplayWidth(grapheme);
    if (graphemeWidth > missingWidth) {
      break;
    }
    result += grapheme;
    missingWidth -= graphemeWidth;
  }
  return result + " ".repeat(missingWidth);
}

export function formatText(text: string, format?: Format): string {
  const words = text.trim().split(/\s+/);

  switch (format) {
    case "camel":
      return words
        .map((word, i) => (i === 0 ? word.toLowerCase() : capitalize(word)))
        .join("");
    case "pascal":
      return words.map(capitalize).join("");
    case "snake":
      return words.join("_").toLowerCase();
    case "kebab":
      return words.join("-").toLowerCase();
    case "upper":
      return text.toUpperCase();
    case "lower":
      return text.toLowerCase();
    case "capitalize":
      return text.split(" ").map(capitalize).join(" ");
    default:
      return text;
  }
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function getDisplayWidth(text: string): number {
  return getGraphemes(text).reduce(
    (width, grapheme) =>
      width +
      (WIDE_GRAPHEME.test(grapheme)
        ? 2
        : [...grapheme.replace(ZERO_WIDTH_CHARACTERS, "")].length),
    0
  );
}

function getGraphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), ({ segment }) => segment);
}

function getIndentationWidth(indentation: string, tabSize: number): number {
  let width = 0;
  for (const char of indentation) {
    width += char === "\t" ? tabSize - (width % tabSize) : 1;
  }
  return width;
}
