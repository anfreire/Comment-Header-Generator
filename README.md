# Comment Header Generator

![Comment Header Generator](assets/icon.png)

A Visual Studio Code extension that helps you create beautifully formatted comment headers and dividers with a single command. It's fully customizable and supports any language or comment style you can imagine!

## Features

- Create single-line or multi-line comment headers with custom text
- Automatically format comments based on the current language
- Support for multiple comment styles (C-style, Shell/Python-style, SQL-style)
- Text formatting options (camelCase, PascalCase, snake_case, kebab-case, capitalize, etc.)
- Automatic indentation handling, with tabs or spaces
- Works on multi-line selections and on several selections at once
- **Complete customization** - create your own comment styles from scratch!

![Python Demo](assets/demo_py.gif)

## Usage

1. Select the text to wrap, or place the cursor where you want the comment
2. Right-click and choose "Wrap in Comment Block", or run it from the command palette (`Ctrl+Shift+P` or `Cmd+Shift+P`)
3. Choose the comment style, if there is more than one
4. If no text is selected, enter the comment text

When there is code after the cursor, the comment is inserted above that line.

To run it from the keyboard, add a shortcut to your `keybindings.json`:

```json
{
  "key": "ctrl+alt+h",
  "command": "commentHeaderGenerator.wrapComment",
  "when": "editorTextFocus && !editorReadonly"
}
```

## Default Language Support

The extension comes with pre-configured comment styles for many languages, but **you can add support for any language** by customizing the settings:

- **C-style comments (`/`)**: JavaScript, TypeScript, Java, C, C++, C#, Go, Rust, JSON, PHP
- **Hash comments (`#`)**: Python, Ruby, Bash, Shell scripts, PHP
- **Dash comments (`-`)**: SQL, MySQL, PL/SQL, T-SQL, PostgreSQL, SQLite

Every other language offers all the styles, until you [map it](#how-configuration-works) to the ones you want.

## Examples

### Single Line Comments

```javascript
// This is a comment header ----------------------------------------------------
```

```python
# This is a comment header -----------------------------------------------------
```

```sql
-- This is a comment header ----------------------------------------------------
```

### Multi-line Comments

```javascript
/******************************************************************************
 *                          This is a comment header                          *
 ******************************************************************************/
```

```python
################################################################################
#                           This is a comment header                           #
################################################################################
```

```sql
--------------------------------------------------------------------------------
--                          This is a comment header                          --
--------------------------------------------------------------------------------
```

## Customization Guide

This extension is **completely modular and customizable**. You can:

- Create new comment styles from scratch
- Modify or replace the default styles
- Add support for new languages
- Customize every aspect of the comment generation

### How Configuration Works

The extension uses two main configuration settings:

1. `commentHeaderGenerator.commentStyles` - Defines the available comment styles
2. `commentHeaderGenerator.languageMapping` - Maps languages to specific comment styles

Your settings are added to the defaults, so you only write what you want to change. For example, this makes the C-style single line comments 100 columns wide, hides the C-style multi-line ones, and uses the C-style comments in React files:

```json
"commentHeaderGenerator.commentStyles": {
  "/": {
    "Single Line": { "width": 100 },
    "Multi Line": null
  }
},
"commentHeaderGenerator.languageMapping": {
  "javascriptreact": "/",
  "typescriptreact": "/"
}
```

Set a style, or a whole section such as `"-"`, to `null` to hide it. When a language has a single style left, it is used without asking.

### Creating Custom Comment Styles

You can use **any identifier** for your comment styles, not just the default ones. For example:

```json
"commentHeaderGenerator.commentStyles": {
  // Styles in "/", "#" and "-" are added to the default ones
  "/": { /* C-style comments */ },

  // You can also create sections with any identifiers you want
  "hearts": {
    "Heart Border": {
      "width": 80,
      "lines": [
        [
          { "type": "segment", "text": "/* " },
          { "type": "filler", "text": "♥ " },
          { "type": "segment", "text": "*/" }
        ],
        [
          { "type": "segment", "text": "/* " },
          { "type": "selection" },
          { "type": "segment", "text": " */" }
        ],
        [
          { "type": "segment", "text": "/* " },
          { "type": "filler", "text": "♥ " },
          { "type": "segment", "text": "*/" }
        ]
      ]
    }
  },
  "banner": {
    "Banner Style": {
      "width": 80,
      "lines": [
        [
          { "type": "segment", "text": "/**" },
          { "type": "filler", "text": "*" }
        ],
        [
          { "type": "segment", "text": " * " },
          { "type": "selection", "format": "capitalize" },
          { "type": "filler", "text": " " }
        ],
        [
          { "type": "filler", "text": "*" },
          { "type": "segment", "text": "**/" }
        ]
      ]
    }
  }
}
```

Then map languages to your custom styles:

```json
"commentHeaderGenerator.languageMapping": {
  "javascript": ["/", "hearts", "banner"],
  "css": "banner"
}
```

The keys are VS Code's [language identifiers](https://code.visualstudio.com/docs/languages/identifiers).

### Detailed Configuration Options

#### Comment Style Definition

Every comment style consists of:

1. **Section** (e.g., "/", "#", "-", or any custom name)
2. **Style** (e.g., "Single Line", "Multi Line", or any custom name)
3. **Template Configuration**:
   - `width`: Total width of the comment (default: 80)
   - `subtractIndentationWidth`: Whether the width includes the indentation (default: false)
   - `lines`: Array of line definitions, each containing content elements

#### Content Elements

There are three types of elements you can use in your comment styles:

1. **Segment** - Static text like comment markers:

   ```json
   { "type": "segment", "text": "// " }
   ```

2. **Selection** - The text being wrapped (user's selected text or input):

   ```json
   { "type": "selection" }
   ```

   With optional formatting:

   ```json
   { "type": "selection", "format": "capitalize" }
   ```

   If no format is specified, the text remains unchanged. Available formats:

   - `camel`: camelCaseFormatting
   - `pascal`: PascalCaseFormatting
   - `snake`: snake_case_formatting
   - `kebab`: kebab-case-formatting
   - `upper`: UPPERCASE FORMATTING
   - `lower`: lowercase formatting
   - `capitalize`: Capitalize Each Word

3. **Filler** - Characters that fill remaining space:

   ```json
   { "type": "filler", "text": "-" }
   ```

   With optional weight for space distribution:

   ```json
   { "type": "filler", "text": "=", "weight": 2 }
   ```

#### Advanced Filler Options

**Multi-Character Fillers**:

```json
{ "type": "filler", "text": "-*-" }
```

**Weighted Fillers** (for distributing space proportionally):

```json
[
  { "type": "filler", "text": "=", "weight": 2 },
  { "type": "filler", "text": "-", "weight": 1 }
]
```

#### Indentation Handling

Comments keep the indentation of the line they are inserted in. By default it is added to the width. To make the width include it:

```json
{
  "width": 80,
  "subtractIndentationWidth": true,
  "lines": [
    /* ... */
  ]
}
```

### Example: Box Comment Style

Here's a complete example of creating a box-style comment:

```json
"commentHeaderGenerator.commentStyles": {
  "box": {
    "Box Style": {
      "width": 80,
      "lines": [
        [
          { "type": "segment", "text": "┌" },
          { "type": "filler", "text": "─" },
          { "type": "segment", "text": "┐" }
        ],
        [
          { "type": "segment", "text": "│ " },
          { "type": "selection" },
          { "type": "filler", "text": " " },
          { "type": "segment", "text": " │" }
        ],
        [
          { "type": "segment", "text": "└" },
          { "type": "filler", "text": "─" },
          { "type": "segment", "text": "┘" }
        ]
      ]
    }
  }
}
```

And mapping it to a language:

```json
"commentHeaderGenerator.languageMapping": {
  "plaintext": "box"
}
```

### Edge Cases

- **No text selected or entered**: The extension will create a comment with empty content.
- **Several lines selected**: Each line becomes its own line in the comment.
- **Comment width too small**: If the text does not fit in the width, an error is shown and nothing is changed.
- **Emojis and wide characters**: They count as two columns, as in the editor. How well they line up depends on your font.
- **Unknown language**: If a language isn't in the mapping, the extension shows all available styles.

## License

MIT

## Author

[André Freire](https://github.com/anfreire)

## Contribute

Feedback and contributions are welcome! Please check out the [repository](https://github.com/anfreire/Comment-Header-Generator).

```sh
npm install
npm test         # runs the tests in VS Code
npm run package  # builds the .vsix
```
