# Change Log

All notable changes to the "Comment Header Generator" extension will be documented in this file.

## [1.1.0] - 2026-12-25

### Fixed

- The default settings work again in JavaScript, TypeScript, Java, C, C++, C#, Go, Rust, JSON and PHP, which failed with `No styles found for key "/"`
- Text that exactly fills the width no longer adds `[object Object]` to the comment
- Selecting a whole line no longer pulls the next line into the comment
- Selecting an indented line from its start no longer loses the indentation of the first line
- Tab indentation is kept, instead of being replaced by one space per tab, and counts with its real width in `subtractIndentationWidth`
- Inserting a comment with code after the cursor puts it above that line, instead of commenting out the code
- Japanese kana, full-width punctuation, `❤️` and other emoji sequences, `♥`, `★` and accented letters written with combining marks no longer misalign the comment
- Fillers that cannot fill the space exactly are padded with spaces, so the end of the line stays aligned
- `camel` and `pascal` capitalize words in every alphabet
- The settings editor accepts language identifiers with punctuation, such as `objective-c`
- `width` is optional and defaults to 80, as documented

### Added

- Several selections are wrapped at once
- Setting a style or a section to `null` hides it
- Works in Restricted Mode

### Changed

- Languages with several sections, such as PHP, show all their styles in one list instead of asking twice
- Comments no longer have whitespace at the end of their lines
- If you defined your own `"/"` styles, the built-in ones now appear next to them, as in the other sections. Set them to `null` to hide them
- `"*"`, the identifier used before 1.0.4, still works in existing settings
- The download went from 1.9 MB to 33 KB

## [1.0.7] - 2025-11-20

### Fixed

- Fixed incorrect line width calculation when using wide Unicode characters (emojis, CJK characters, etc.)
- Wide characters like 💾 now correctly occupy 2 display columns instead of being counted as 1
- Filler text now properly handles wide characters to prevent lines from extending beyond the configured width

## [1.0.6] - 2025-06-26

### Added

- Multi-line selection support - each selected line now gets its own comment formatting

## [1.0.5] - 2025-05-12

### Improved

- Completely revamped README with comprehensive customization guide
- Added detailed explanations for each configuration option
- Added concrete examples of custom comment styles (hearts, banner, box)
- Renamed "Supported Languages" section to "Default Language Support" to clarify customizability
- Added "Edge Cases" section to documentation
- Restructured documentation to emphasize the extension's fully modular nature

## [1.0.4] - 2025-05-12

### Added

- Added "capitalize" formatting option for comment text (capitalizes the first letter of each word)

### Changed

- Changed default comment style identifier from "\*" to "/" to better reflect C-style comment syntax
- Updated all language mappings to use the new "/" identifier instead of "\*"

## [1.0.3] - 2025-05-11

### Fixed

- Removed `enum` restriction on `commentHeaderGenerator.languageMapping` to allow custom comment style identifiers beyond the default `"*"`, `"#"` and `"-"`.

## [1.0.2] - 2025-05-11

### Added

- Defined JSON schema for `commentStyles` and `languageMapping`
- Added support for `subtractIndentationWidth` with type hints

## [1.0.0] - 2025-05-11

### Added

- Initial release of Comment Header Generator
- Support for C-style (`*`), Shell/Python-style (`#`), and SQL-style (`-`) comments
- Single-line and multi-line comment formats
- Text formatting options (camelCase, PascalCase, snake_case, kebab-case, UPPERCASE, lowercase)
- Automatic language detection
- Indentation handling
- Configurable comment styles through settings
- Support for multiple comment styles per language (e.g., PHP)
