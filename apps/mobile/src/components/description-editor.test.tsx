import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import type { ComponentProps } from 'react';
import type {
  EnrichedMarkdownTextInput,
  EnrichedMarkdownTextInputInstance,
  StyleState,
} from 'react-native-enriched-markdown';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DescriptionEditor } from './description-editor';
import { toUrl } from './description-toolbar';
import { ToolbarHostContext } from './form-screen';

type InputProps = ComponentProps<typeof EnrichedMarkdownTextInput>;
let mockProps: InputProps;
let mockInput: jest.Mocked<EnrichedMarkdownTextInputInstance>;

// The package's own substitute, which ignores the events that only the real
// editor sends. This keeps hold of them, so that a test can send them.
jest.mock('react-native-enriched-markdown', () => {
  const { EnrichedMarkdownTextInput: Input } = jest.requireActual<
    typeof import('react-native-enriched-markdown')
  >('react-native-enriched-markdown/jest');
  return {
    EnrichedMarkdownTextInput: (props: InputProps) => {
      mockProps = props;
      return (
        <Input
          {...props}
          ref={{
            get current() {
              return mockInput;
            },
            set current(input) {
              if (!input) return;
              mockInput = input as typeof mockInput;
              if (props.ref) props.ref.current = input;
            },
          }}
        />
      );
    },
  };
});

const off = { isActive: false };
const plain: StyleState = {
  bold: off,
  italic: off,
  underline: off,
  strikethrough: off,
  spoiler: off,
  link: { isActive: false, destination: '' },
  heading: { isActive: false, level: 1 },
  unorderedList: { isActive: false, depth: 0 },
  orderedList: { isActive: false, depth: 0 },
  blockquote: off,
  codeBlock: off,
  taskList: { isActive: false, depth: 0, checked: false },
};

const onChange = jest.fn();
const open = async (markdown: string, editable = true) => {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <ToolbarHostContext value="toolbar">
        <DescriptionEditor
          markdown={markdown}
          editable={editable}
          onChange={onChange}
        />
      </ToolbarHostContext>
      <PortalHost name="toolbar" />
    </SafeAreaProvider>,
  );
  await act(async () => {});
};
const focus = () => fireEvent(screen.getByLabelText('Description'), 'focus');
const press = (name: string) =>
  fireEvent.press(screen.getByRole('button', { name }));
const report = (state: Partial<StyleState>) =>
  act(() => mockProps.onChangeState?.({ ...plain, ...state }));
const select = (start: number, end: number) =>
  act(() => mockProps.onChangeSelection?.({ start, end }));

beforeEach(() => jest.clearAllMocks());

describe('editing a description', () => {
  it('does not count moving the cursor as a change', async () => {
    await open('* [ ] a `b`');
    const written = await mockInput.getMarkdown();
    await act(() => mockProps.onChangeMarkdown?.(written));
    expect(onChange).not.toHaveBeenCalled();

    await act(() => mockProps.onChangeMarkdown?.('- [x] a \\`b\\`'));
    expect(onChange).toHaveBeenLastCalledWith('- [x] a `b`');
    // Changing it back is a change.
    await act(() => mockProps.onChangeMarkdown?.(written));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('shows the toolbar only while editing', async () => {
    await open('text');
    expect(screen.queryByRole('button', { name: 'Bold' })).toBeNull();
    await focus();
    await press('Checklist');
    expect(mockInput.toggleTaskList).toHaveBeenCalled();
    await press('Heading 2');
    expect(mockInput.toggleHeading).toHaveBeenCalledWith(2);
    await fireEvent(screen.getByLabelText('Description'), 'blur');
    expect(screen.queryByRole('button', { name: 'Bold' })).toBeNull();
  });

  it('shows what is at the cursor, and what can be used there', async () => {
    await open('text');
    await focus();
    await report({ bold: { isActive: true } });
    expect(screen.getByRole('button', { name: 'Bold' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Indent' })).toBeDisabled();

    await report({ codeBlock: { isActive: true } });
    expect(screen.getByRole('button', { name: 'Bold' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Link' })).toBeDisabled();
  });
});

describe('links', () => {
  it('links the selected text', async () => {
    await open('some text');
    await focus();
    await select(5, 9);
    await press('Link');
    await fireEvent(screen.getByLabelText('Description'), 'blur');
    expect(screen.queryByLabelText('Link text')).toBeNull();
    await fireEvent.changeText(
      screen.getByLabelText('Link address'),
      'example.com',
    );
    await press('Add link');
    expect(mockInput.setSelection).toHaveBeenLastCalledWith(5, 9);
    expect(mockInput.setLink).toHaveBeenCalledWith('https://example.com');
    expect(screen.queryByLabelText('Link address')).toBeNull();
  });

  it('adds a link where nothing is selected', async () => {
    await open('');
    await focus();
    await press('Link');
    await fireEvent.changeText(screen.getByLabelText('Link text'), 'A site');
    await fireEvent.changeText(
      screen.getByLabelText('Link address'),
      'https://example.com',
    );
    await press('Add link');
    expect(mockInput.insertLink).toHaveBeenCalledWith(
      'A site',
      'https://example.com',
    );
  });

  it('stops when the description is edited instead', async () => {
    await open('some text');
    await focus();
    await select(5, 9);
    await press('Link');
    await fireEvent(screen.getByLabelText('Description'), 'blur');
    await focus();
    expect(screen.queryByLabelText('Link address')).toBeNull();
    expect(mockInput.setLink).not.toHaveBeenCalled();
  });

  // The editor tests each whole word.
  it.each([
    ['https://example.com/a_(b)', true],
    ['https://example.com/a?b=c', true],
    ['https://example.com/', true],
    ['https://example.com/a.', false],
    ['https://example.com/a)', false],
    ['(https://example.com/a', false],
    ['notes.md', false],
  ])('while typing, links %s: %s', async (word, isLink) => {
    await open('');
    const pattern = mockProps.linkRegex;
    expect(pattern?.exec(word)?.[0] === word).toBe(isLink);
  });

  it('changes and removes a link', async () => {
    await open('[a](https://example.com)');
    await focus();
    await report({
      link: { isActive: true, destination: 'https://example.com' },
    });
    await press('Link');
    expect(screen.getByLabelText('Link address')).toHaveDisplayValue(
      'https://example.com',
    );
    await press('Remove link');
    expect(mockInput.removeLink).toHaveBeenCalled();
  });

  it.each([
    ['example.com', 'https://example.com'],
    ['localhost:3000/a', 'https://localhost:3000/a'],
    [' http://example.com ', 'http://example.com'],
    ['mailto:a@example.com', 'mailto:a@example.com'],
    ['javascript:alert(1)', null],
    ['two words', null],
    ['', null],
  ])('reads %j as %j', (address, url) => {
    expect(toUrl(address)).toBe(url);
  });
});
