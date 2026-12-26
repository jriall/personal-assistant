import {
  BlockNoteEditor,
  BlockNoteSchema,
  createCodeBlockSpec,
  createExtension,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultStyleSpecs,
} from '@blocknote/core';
import { en } from '@blocknote/core/locales';

// Descriptions are stored as Markdown and edited as BlockNote's blocks. Only
// formats that Markdown and the Android editor can also hold are allowed, so
// that nothing disappears on saving.
const schema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph: defaultBlockSpecs.paragraph,
    heading: createHeadingBlockSpec({
      levels: [1, 2, 3],
      allowToggleHeadings: false,
    }),
    bulletListItem: defaultBlockSpecs.bulletListItem,
    numberedListItem: defaultBlockSpecs.numberedListItem,
    checkListItem: defaultBlockSpecs.checkListItem,
    quote: defaultBlockSpecs.quote,
    // Tab moves on from the editor, so that it cannot trap the keyboard.
    codeBlock: createCodeBlockSpec({ indentLineWithTab: false }),
  },
  styleSpecs: {
    bold: defaultStyleSpecs.bold,
    italic: defaultStyleSpecs.italic,
    strike: defaultStyleSpecs.strike,
    code: defaultStyleSpecs.code,
  },
});

export type RichTextEditor = typeof schema.BlockNoteEditor;

const LIST_ITEMS = ['bulletListItem', 'numberedListItem', 'checkListItem'];

/** Markdown can only hold a nested block inside a list item. */
function canNest(editor: RichTextEditor) {
  const block =
    editor.getSelection()?.blocks[0] ?? editor.getTextCursorPosition().block;
  const previous = editor.getPrevBlock(block);
  return (
    LIST_ITEMS.includes(block.type) &&
    previous !== undefined &&
    LIST_ITEMS.includes(previous.type)
  );
}

/** Tab nests a list item where it can, and otherwise leaves the editor. */
const nestOnlyLists = createExtension(({ editor }) => ({
  key: 'nestOnlyLists',
  mount: ({ dom, signal }) => {
    dom.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Tab' || event.shiftKey) return;
        if (!canNest(editor as unknown as RichTextEditor)) {
          event.stopImmediatePropagation();
        }
      },
      { capture: true, signal },
    );
  },
}));

export const createEditor = (label: string, markdown: string) => {
  const editor: RichTextEditor = BlockNoteEditor.create({
    schema,
    extensions: [nestOnlyLists()],
    dictionary: {
      ...en,
      placeholders: {
        ...en.placeholders,
        emptyDocument: 'Add a description, or type / for formatting',
        default: 'Type / for formatting',
      },
    },
    domAttributes: { editor: { 'aria-label': label } },
    pasteHandler: ({ event, editor, defaultPasteHandler }) =>
      paste(event, editor, defaultPasteHandler),
  });
  setMarkdown(editor, markdown);
  return editor;
};

// Code comes first, because nothing inside it needs escaping.
const NEEDS_ESCAPING = new RegExp(
  [
    /^ *(?<fence>```+|~~~+)[\s\S]*?(?:^ *\k<fence>|(?![\s\S]))/,
    /(?<!`)(?<ticks>`+)(?!`)[\s\S]*?(?<!`)\k<ticks>(?!`)/,
    /\\[\s\S]/,
    // BlockNote writes a line break as <br> where Markdown has no other way.
    /<br>/,
    /(?<html><(?=[a-z/!?]))/,
    /(?<image>!(?=\[))/,
    // A dividing line, and the line below the headings of a table.
    /^ *(?<line>(?<rule>[-*_]) *(?:\k<rule> *){2,}$|\|?[ :-]*-[ :-]*\|[ |:-]*$)/,
  ]
    .map(({ source }) => source)
    .join('|'),
  'gim',
);

/**
 * Makes formats that the editor lacks show as they were written. Otherwise
 * BlockNote removes them, along with ordinary text such as `List<string>`.
 */
export const escapeUnsupported = (markdown: string) =>
  markdown.replace(NEEDS_ESCAPING, (match, ...rest) => {
    const groups = rest.at(-1) as Record<string, string | undefined>;
    if (groups.line) {
      return match.replace(groups.line, `\\${groups.line}`);
    }
    return groups.html || groups.image ? `\\${match}` : match;
  });

export function setMarkdown(editor: RichTextEditor, markdown: string) {
  const blocks = editor.tryParseMarkdownToBlocks(escapeUnsupported(markdown));
  // Undo must not bring back what was there before.
  editor.transact((transaction) => {
    transaction.setMeta('addToHistory', false);
    editor.replaceBlocks(
      editor.document,
      blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
    );
  });
}

export const getMarkdown = (editor: RichTextEditor) =>
  editor.blocksToMarkdownLossy(editor.document).trim();

function paste(
  { clipboardData }: ClipboardEvent,
  editor: RichTextEditor,
  pasteAsUsual: (options: {
    prioritizeMarkdownOverHTML: boolean;
  }) => boolean | undefined,
) {
  if (!clipboardData) return true;
  const text = clipboardData.getData('text/plain');
  const html = clipboardData.getData('text/html');
  const isRich =
    html !== '' ||
    clipboardData.types.includes('blocknote/html') ||
    clipboardData.types.includes('vscode-editor-data');
  const isInCode = editor.getTextCursorPosition().block.type === 'codeBlock';
  if (isInCode || (isRich && !/<table/i.test(html))) {
    const result = pasteAsUsual({ prioritizeMarkdownOverHTML: false });
    removeUnsupportedProps(editor);
    return result;
  }
  // The text of a table has a line for each row, which its HTML would lose.
  if (isRich) editor.pasteText(text);
  // Neither, such as an image, leaves nothing to paste.
  else if (text) editor.pasteMarkdown(escapeUnsupported(text));
  return true;
}

/** Pasted text can bring colours and alignment, which Markdown cannot hold. */
function removeUnsupportedProps(editor: RichTextEditor) {
  editor.forEachBlock((block) => {
    const { props } = block;
    const isPlain =
      !('textColor' in props) ||
      (props.textColor === 'default' &&
        props.backgroundColor === 'default' &&
        (!('textAlignment' in props) || props.textAlignment === 'left'));
    if (!isPlain) {
      editor.updateBlock(block, {
        props: {
          textColor: 'default',
          backgroundColor: 'default',
          ...('textAlignment' in props && { textAlignment: 'left' }),
        },
      });
    }
    return true;
  });
}
