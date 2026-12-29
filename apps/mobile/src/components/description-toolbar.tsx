import {
  BoldIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  SquareCodeIcon,
  StrikethroughIcon,
  TextQuoteIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState, type RefObject } from 'react';
import { Keyboard, Pressable, ScrollView, View } from 'react-native';
import type {
  EnrichedMarkdownTextInputInstance as Editor,
  StyleState,
} from 'react-native-enriched-markdown';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The text that a link is for, and its address if it already has one. */
export type LinkTarget = { start: number; end: number; address: string | null };

type Action = {
  label: string;
  Icon: LucideIcon;
  run: (editor: Editor) => void;
  isActive?: (state: StyleState) => boolean;
  isDisabled?: (state: StyleState) => boolean;
};

const isList = (state: StyleState) =>
  state.unorderedList.isActive ||
  state.orderedList.isActive ||
  state.taskList.isActive;
// Code is plain text.
const isCode = (state: StyleState) => state.codeBlock.isActive;

const heading = (level: 1 | 2 | 3, Icon: LucideIcon): Action => ({
  label: `Heading ${level}`,
  Icon,
  run: (editor) => editor.toggleHeading(level),
  isActive: (state) => state.heading.isActive && state.heading.level === level,
});

const styles: Action[] = [
  {
    label: 'Bold',
    Icon: BoldIcon,
    run: (editor) => editor.toggleBold(),
    isActive: (state) => state.bold.isActive,
    isDisabled: isCode,
  },
  {
    label: 'Italic',
    Icon: ItalicIcon,
    run: (editor) => editor.toggleItalic(),
    isActive: (state) => state.italic.isActive,
    isDisabled: isCode,
  },
  {
    label: 'Strikethrough',
    Icon: StrikethroughIcon,
    run: (editor) => editor.toggleStrikethrough(),
    isActive: (state) => state.strikethrough.isActive,
    isDisabled: isCode,
  },
];

const blocks: Action[] = [
  {
    label: 'Checklist',
    Icon: ListChecksIcon,
    run: (editor) => editor.toggleTaskList(),
    isActive: (state) => state.taskList.isActive,
  },
  {
    label: 'Bullet list',
    Icon: ListIcon,
    run: (editor) => editor.toggleUnorderedList(),
    isActive: (state) => state.unorderedList.isActive,
  },
  {
    label: 'Numbered list',
    Icon: ListOrderedIcon,
    run: (editor) => editor.toggleOrderedList(),
    isActive: (state) => state.orderedList.isActive,
  },
  {
    label: 'Indent',
    Icon: IndentIncreaseIcon,
    run: (editor) => editor.indentList(),
    isDisabled: (state) => !isList(state),
  },
  {
    label: 'Outdent',
    Icon: IndentDecreaseIcon,
    run: (editor) => editor.outdentList(),
    isDisabled: (state) => !isList(state),
  },
  heading(1, Heading1Icon),
  heading(2, Heading2Icon),
  heading(3, Heading3Icon),
  {
    label: 'Quote',
    Icon: TextQuoteIcon,
    run: (editor) => editor.toggleBlockquote(),
    isActive: (state) => state.blockquote.isActive,
  },
  {
    label: 'Code block',
    Icon: SquareCodeIcon,
    run: (editor) => editor.toggleCodeBlock(),
    isActive: isCode,
  },
];

/** Formats the text at the cursor. */
export function DescriptionToolbar({
  editor,
  state,
  link,
  onOpenLink,
  onCloseLink,
}: {
  editor: RefObject<Editor | null>;
  state: StyleState | null;
  /** What is being linked, while its address is being typed. */
  link: LinkTarget | null;
  onOpenLink: () => void;
  onCloseLink: (change?: (editor: Editor) => void) => void;
}) {
  const insets = useSafeAreaInsets();
  const isKeyboardOpen = useIsKeyboardOpen();
  const button = ({ label, Icon, run, isActive, isDisabled }: Action) => (
    <ToolbarButton
      key={label}
      label={label}
      Icon={Icon}
      isActive={state !== null && isActive?.(state) === true}
      isDisabled={state !== null && isDisabled?.(state) === true}
      onPress={() => editor.current && run(editor.current)}
    />
  );
  return (
    <View
      className="border-t border-border bg-card"
      // Android's back gesture closes the keyboard and leaves the cursor.
      style={{ paddingBottom: isKeyboardOpen ? 0 : insets.bottom }}
    >
      {link ? (
        <LinkForm link={link} onClose={onCloseLink} />
      ) : (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
        >
          {styles.map(button)}
          <ToolbarButton
            label="Link"
            Icon={LinkIcon}
            isActive={state?.link.isActive === true}
            isDisabled={state !== null && isCode(state)}
            onPress={onOpenLink}
          />
          {blocks.map(button)}
        </ScrollView>
      )}
    </View>
  );
}

const ToolbarButton = ({
  label,
  Icon,
  isActive,
  isDisabled,
  onPress,
}: {
  label: string;
  Icon: LucideIcon;
  isActive: boolean;
  isDisabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    aria-selected={isActive}
    disabled={isDisabled}
    className={cn(
      'size-12 items-center justify-center active:bg-accent',
      isActive && 'bg-accent',
      isDisabled && 'opacity-30',
    )}
    onPress={onPress}
  >
    <Icon size={22} color={isActive ? colors.ring : colors.foreground} />
  </Pressable>
);

/** Stays in the toolbar, because the keyboard would cover a sheet. */
function LinkForm({
  link,
  onClose,
}: {
  link: LinkTarget;
  onClose: (change?: (editor: Editor) => void) => void;
}) {
  const isNew = link.address === null;
  const needsText = isNew && link.start === link.end;
  const [text, setText] = useState('');
  const [address, setAddress] = useState(link.address ?? '');

  function submit() {
    const url = toUrl(address);
    if (!url) return;
    onClose((editor) =>
      needsText
        ? editor.insertLink(text.trim() || address.trim(), url)
        : editor.setLink(url),
    );
  }

  return (
    <View className="gap-2 p-2">
      {needsText && (
        <Input
          accessibilityLabel="Link text"
          placeholder="Text"
          autoFocus
          value={text}
          onChangeText={setText}
        />
      )}
      <Input
        accessibilityLabel="Link address"
        placeholder="Address"
        autoFocus={!needsText}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="url"
        returnKeyType="done"
        submitBehavior="submit"
        value={address}
        onChangeText={setAddress}
        onSubmitEditing={submit}
      />
      <View className="flex-row justify-end gap-2">
        <Button variant="secondary" onPress={() => onClose()}>
          <Text>Cancel</Text>
        </Button>
        {!isNew && (
          <Button
            variant="secondary"
            onPress={() => onClose((editor) => editor.removeLink())}
          >
            <Text>Remove link</Text>
          </Button>
        )}
        <Button size="sm" disabled={!toUrl(address)} onPress={submit}>
          <Text>{isNew ? 'Add link' : 'Save link'}</Text>
        </Button>
      </View>
    </View>
  );
}

/** A full address, or null if it would not open. */
export function toUrl(address: string) {
  const trimmed = address.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^(https?:\/\/|mailto:|tel:)./i.test(trimmed)) return trimmed;
  // Another kind, such as `javascript:`, but not a port as in `localhost:3000`.
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(trimmed)) return null;
  return `https://${trimmed}`;
}

function useIsKeyboardOpen() {
  const [isOpen, setIsOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', () => setIsOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setIsOpen(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return isOpen;
}
