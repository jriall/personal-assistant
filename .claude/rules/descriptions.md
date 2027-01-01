---
paths:
  - '{apps,packages}/**/*{description,markdown,rich-text}*'
  - '{apps,packages}/**/*{description,markdown,rich-text}*/**'
  - 'apps/mobile/package.json'
  - 'apps/web/package.json'
---

# Descriptions

- Tasks, books, notes, projects and areas have descriptions, which are Markdown and work in the same way. Every client must keep any format that another client can add, so support a new format in the installed Android app before adding it to the web app.
- Descriptions may hold headings, bold, italic, strikethrough, inline code, links, nested bullet and numbered lists, checklists, quotes and code blocks. Every other format is turned off in the web editor, because Markdown or the Android editor could not keep it.
- The web editor is BlockNote, without its `xl-*` packages, which are GPL or paid. Forms use it too, as `DescriptionField`, but without its block menu. The Android editor is `react-native-enriched-markdown`, which is native. It uses an exact nightly version until 1.3.0 is released, because 1.2.0 cannot edit checklists, quotes or code blocks. Move to 1.3.0 when it is released.
- `toEditor` and `fromEditor` in the Android app convert descriptions for its editor, which would otherwise lose some formats, and its tests use the editor's own reader and writer. Run them before changing its version, and check typing on the phone. Inline code shows there as plain text with its backticks. Editing on the phone starts every numbered list from 1, and allows lists six levels deep. Pasting there does not go through `toEditor`, so it loses inline code marks and tables.
