'use client';

import '@blocknote/shadcn/style.css';
import './description-editor.css';
import {
  filterSuggestionItems,
  FormattingToolbarExtension,
  SuggestionMenu,
} from '@blocknote/core/extensions';
import {
  BasicTextStyleButton,
  BlockTypeSelect,
  CreateLinkButton,
  DragHandleButton,
  DragHandleMenu,
  FormattingToolbar,
  FormattingToolbarController,
  getDefaultReactSlashMenuItems,
  RemoveBlockItem,
  SideMenu,
  SideMenuController,
  SuggestionMenuController,
} from '@blocknote/react';
import { BlockNoteView } from '@blocknote/shadcn';
import {
  errorMessage,
  RequestError,
  type Autosave,
} from '@personal-assistant/shared';
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  useDescriptionAutosave,
  type DescribedItem,
  type DescribedKind,
} from '@/hooks/use-description-autosave';
import {
  createEditor,
  getMarkdown,
  type RichTextEditor,
} from '@/lib/rich-text';
import { cn } from '@/lib/utils';

export default function DescriptionEditor({
  kind,
  item,
}: {
  kind: DescribedKind;
  item: DescribedItem;
}) {
  const [loaded, setLoaded] = useState({
    description: item.description ?? '',
    version: 0,
  });
  const autosave = useDescriptionAutosave(kind, item, (description) => {
    setLoaded(({ version }) => ({ description, version: version + 1 }));
  });
  return (
    <div className="flex flex-col gap-2">
      {/* Starts again after a change elsewhere, so that undo cannot mix the two. */}
      <Editor
        key={loaded.version}
        autosave={autosave}
        description={loaded.description}
      />
      <Status autosave={autosave} />
    </div>
  );
}

function Editor({
  autosave,
  description,
}: {
  autosave: Autosave;
  description: string;
}) {
  const [editor] = useState(() => {
    const editor = createEditor(
      'Description',
      autosave.hasUnsaved ? autosave.latest : description,
    );
    // BlockNote may write the same text differently, which is not a change.
    autosave.accept(description, getMarkdown(editor));
    return editor;
  });

  useEffect(
    () => editor.onChange(() => autosave.change(() => getMarkdown(editor))),
    [editor, autosave],
  );

  return (
    <RichText editor={editor} onBlur={() => void autosave.flush()}>
      <SideMenuController sideMenu={BlockMenu} />
    </RichText>
  );
}

/** A field of a form. Has no block menu, because it has no margin for one. */
export function FormEditor({
  markdown,
  onChange,
}: {
  /** What it starts with. */
  markdown: string;
  onChange: (markdown: string) => void;
}) {
  const [editor] = useState(() => createEditor('Description', markdown));

  /** Closes only the editor's menu, and not also the dialog that it is in. */
  function onKeyDownCapture(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    const slashMenu = editor.getExtension(SuggestionMenu);
    const toolbar = editor.getExtension(FormattingToolbarExtension);
    if (slashMenu?.shown()) slashMenu.closeMenu();
    else if (toolbar?.store.state) toolbar.store.setState(false);
    else return;
    event.stopPropagation();
    editor.focus();
  }

  return (
    <div onKeyDownCapture={onKeyDownCapture}>
      <RichText
        editor={editor}
        className="description-field"
        onChange={() => onChange(getMarkdown(editor))}
      />
    </div>
  );
}

const RichText = ({
  editor,
  className,
  children,
  ...props
}: {
  editor: RichTextEditor;
  className?: string;
  onBlur?: () => void;
  onChange?: () => void;
  children?: ReactNode;
}) => (
  <BlockNoteView
    {...props}
    editor={editor}
    theme="dark"
    className={cn('description-editor', className)}
    formattingToolbar={false}
    sideMenu={false}
    slashMenu={false}
    emojiPicker={false}
  >
    <FormattingToolbarController formattingToolbar={Toolbar} />
    {children}
    <SuggestionMenuController
      triggerCharacter="/"
      getItems={async (query) =>
        filterSuggestionItems(
          // Opens the emoji picker, which is turned off.
          getDefaultReactSlashMenuItems(editor).filter(
            ({ title }) => title !== 'Emoji',
          ),
          query,
        )
      }
    />
  </BlockNoteView>
);

const Toolbar = () => (
  <FormattingToolbar>
    <BlockTypeSelect />
    <BasicTextStyleButton basicTextStyle="bold" />
    <BasicTextStyleButton basicTextStyle="italic" />
    <BasicTextStyleButton basicTextStyle="strike" />
    <BasicTextStyleButton basicTextStyle="code" />
    <CreateLinkButton />
  </FormattingToolbar>
);

// Leaves out the button that adds a block, because the margin only has room for
// one and typing / does the same.
const BlockMenu = () => (
  <SideMenu>
    <DragHandleButton
      dragHandleMenu={() => (
        <DragHandleMenu>
          <RemoveBlockItem>Delete</RemoveBlockItem>
        </DragHandleMenu>
      )}
    />
  </SideMenu>
);

function Status({ autosave }: { autosave: Autosave }) {
  const status = useSyncExternalStore(autosave.subscribe, autosave.getStatus);
  if (status.state === 'failed') {
    const { error } = status;
    if (error instanceof RequestError && error.status === 401) {
      return (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t save the description, because you are signed out. Keep this
          page open and{' '}
          <a href="/sign-in" target="_blank" className="underline">
            sign in in a new tab
          </a>
          . It will then save by itself.
        </p>
      );
    }
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn’t save the description. {errorMessage(error)}
      </p>
    );
  }
  // Not announced to screen readers, because it changes at every pause.
  return (
    <p className="min-h-5 text-sm text-muted-foreground">
      {(status.state === 'saving' || status.state === 'saved') && (
        <span key={status.state} className="animate-in fade-in-0">
          {status.state === 'saving' ? 'Saving…' : 'Saved'}
        </span>
      )}
    </p>
  );
}
