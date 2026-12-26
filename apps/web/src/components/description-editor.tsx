'use client';

import '@blocknote/shadcn/style.css';
import './description-editor.css';
import { filterSuggestionItems } from '@blocknote/core/extensions';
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
import type { Task } from '@personal-assistant/api-client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useDescriptionAutosave } from '@/hooks/use-description-autosave';
import { errorMessage } from '@/lib/api';
import type { Autosave } from '@/lib/autosave';
import { createEditor, getMarkdown, setMarkdown } from '@/lib/rich-text';

export default function DescriptionEditor({ task }: { task: Task }) {
  const description = task.description ?? '';
  const autosave = useDescriptionAutosave(task);
  const [editor] = useState(() => {
    const editor = createEditor(
      'Description',
      autosave.hasUnsaved ? autosave.latest : description,
    );
    // BlockNote may write the same text differently, which is not a change.
    autosave.accept(getMarkdown(editor));
    return editor;
  });
  const lastSeen = useRef(description);
  const isReplacing = useRef(false);

  useEffect(
    () =>
      editor.onChange(() => {
        if (!isReplacing.current) autosave.change(() => getMarkdown(editor));
      }),
    [editor, autosave],
  );

  // Shows a description that was changed elsewhere.
  useEffect(() => {
    if (description === lastSeen.current) return;
    lastSeen.current = description;
    if (autosave.hasUnsaved || description === autosave.saved) return;
    isReplacing.current = true;
    setMarkdown(editor, description);
    isReplacing.current = false;
    autosave.accept(getMarkdown(editor));
  }, [description, editor, autosave]);

  return (
    <div className="flex flex-col gap-2">
      <BlockNoteView
        editor={editor}
        theme="light"
        className="description-editor"
        onBlur={() => void autosave.flush()}
        formattingToolbar={false}
        sideMenu={false}
        slashMenu={false}
        emojiPicker={false}
      >
        <FormattingToolbarController formattingToolbar={Toolbar} />
        <SideMenuController sideMenu={BlockMenu} />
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
      <Status autosave={autosave} />
    </div>
  );
}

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
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn’t save the description. {errorMessage(status.error)}
      </p>
    );
  }
  // Not announced to screen readers, because it changes at every pause.
  return (
    <p className="min-h-5 text-sm text-muted-foreground">
      {status.state === 'saving' && 'Saving…'}
      {status.state === 'saved' && 'Saved'}
    </p>
  );
}
