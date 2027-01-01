import { Portal } from '@rn-primitives/portal';
import { useContext, useEffect, useRef, useState } from 'react';
import {
  EnrichedMarkdownTextInput,
  type EnrichedMarkdownTextInputInstance,
  type StyleState,
} from 'react-native-enriched-markdown';
import {
  DescriptionToolbar,
  type LinkTarget,
} from '@/components/description-toolbar';
import { ToolbarHostContext } from '@/components/form-screen';
import { fromEditor, toEditor } from '@/lib/editor-markdown';
import { colors } from '@/lib/theme';

/**
 * Edits Markdown as rich text. It keeps its own text, so later changes to
 * `markdown` do nothing. Give it a new `key` to replace the text.
 */
export function DescriptionEditor({
  markdown,
  editable = true,
  isFormField = false,
  onChange,
  onBlur,
}: {
  markdown: string;
  editable?: boolean;
  /** Has a box, like the other fields. Otherwise it is part of the page. */
  isFormField?: boolean;
  onChange: (markdown: string) => void;
  onBlur?: () => void;
}) {
  const editor = useRef<EnrichedMarkdownTextInputInstance>(null);
  const [initial] = useState(() => toEditor(markdown));
  const [isFocused, setIsFocused] = useState(false);
  const [state, setState] = useState<StyleState | null>(null);
  const [link, setLink] = useState<LinkTarget | null>(null);
  const selection = useRef({ start: 0, end: 0 });
  const toolbarHost = useContext(ToolbarHostContext);

  // How the editor writes the text that it was given, until that changes. Just
  // moving the cursor can report a change, which would save the same text again.
  const unchanged = useRef<string | null>(null);
  useEffect(() => {
    editor.current?.getMarkdown().then(
      (written) => (unchanged.current = written),
      () => {}, // It closed first.
    );
  }, []);

  function handleChange(written: string) {
    if (written === unchanged.current) return;
    unchanged.current = null;
    onChange(fromEditor(written));
  }

  function openLink() {
    const { start, end } = selection.current;
    setLink({
      start,
      end,
      address: state?.link.isActive ? state.link.destination : null,
    });
  }

  function closeLink(
    change?: (input: EnrichedMarkdownTextInputInstance) => void,
  ) {
    const input = editor.current;
    if (input && link) {
      // Typing the address took the cursor away.
      input.focus();
      input.setSelection(link.start, link.end);
      change?.(input);
    }
    setLink(null);
  }

  return (
    <>
      <EnrichedMarkdownTextInput
        ref={editor}
        accessibilityLabel="Description"
        defaultValue={initial}
        editable={editable}
        // Grows with its text, so that only the screen scrolls.
        scrollEnabled={false}
        markdownShortcuts
        // Leaves out what the web editor lacks.
        formatMenuConfig={{
          underline: { enabled: false },
          spoiler: { enabled: false },
          // It does not check the address, unlike the one in the toolbar.
          link: { enabled: false },
        }}
        linkRegex={ADDRESS}
        cursorColor={colors.foreground}
        selectionColor={colors.primary}
        // Without a box, nothing else shows where to tap.
        placeholder={isFormField ? undefined : 'Add a description'}
        placeholderTextColor={colors.mutedForeground}
        style={{
          // Shorter in a form, so that the rest of it fits on the screen.
          minHeight: isFormField ? 96 : 128,
          fontSize: 16,
          lineHeight: 24,
          color: colors.foreground,
          ...(isFormField && {
            borderWidth: 1,
            borderRadius: 8,
            borderColor: isFocused ? colors.ring : colors.input,
            backgroundColor: colors.card,
            paddingHorizontal: 12,
            paddingVertical: 10,
          }),
        }}
        markdownStyle={markdownStyle}
        onChangeMarkdown={handleChange}
        onChangeState={setState}
        onChangeSelection={(range) => (selection.current = range)}
        onFocus={() => {
          setIsFocused(true);
          // Editing can move the text that the link was for.
          setLink(null);
        }}
        onBlur={() => {
          setIsFocused(false);
          onBlur?.();
        }}
      />
      {toolbarHost && editable && (isFocused || link) && (
        <Portal name={toolbarHost} hostName={toolbarHost}>
          <DescriptionToolbar
            editor={editor}
            state={state}
            link={link}
            onOpenLink={openLink}
            onCloseLink={closeLink}
          />
        </Portal>
      )}
    </>
  );
}

// Only full addresses, because `notes.md` is not a website, and without the
// punctuation of the sentence around them.
const ADDRESS =
  /https?:\/\/(?:[^\s<>()]|\([^\s<>()]*\))*(?:[^\s<>().,:;!?'"*_~\]]|\([^\s<>()]*\))/i;

const markdownStyle = {
  link: { color: colors.ring },
  h1: { fontSize: 24, color: colors.foreground },
  h2: { fontSize: 20, color: colors.foreground },
  h3: { fontSize: 18, color: colors.foreground },
  blockquote: { borderColor: colors.primary, color: colors.mutedForeground },
  codeBlock: {
    color: colors.foreground,
    backgroundColor: colors.muted,
    borderColor: colors.border,
    padding: 12,
  },
  taskList: {
    checkedColor: colors.ring,
    checkmarkColor: colors.primaryForeground,
    borderColor: colors.input,
    checkboxSize: 20,
    checkedTextColor: colors.mutedForeground,
  },
};
