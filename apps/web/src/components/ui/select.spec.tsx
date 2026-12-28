// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Select, SelectContent, SelectItem, SelectTrigger } from './select';

/** Ends the animation of the dropdown closing. */
let endAnimation: () => void;
let root: Root;

/** A dropdown below a field that is swapped for a button when it is saved. */
const show = (state: { isEditing: boolean; isOpen: boolean }) =>
  root.render(
    <>
      {state.isEditing ? (
        <input aria-label="Field" />
      ) : (
        <button autoFocus>Saved</button>
      )}
      <Select open={state.isOpen}>
        <SelectTrigger>Trigger</SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectItem value="one">One</SelectItem>
        </SelectContent>
      </Select>
    </>,
  );

const find = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
};
const popup = () => find('[data-slot=select-content]');
const isClosing = () =>
  vi.waitFor(() => expect(popup().hasAttribute('data-closed')).toBe(true));

beforeEach(async () => {
  const animation = new Promise<void>((resolve) => (endAnimation = resolve));
  Element.prototype.getAnimations = function () {
    return this.matches('[data-closed][data-slot=select-content]')
      ? [{ finished: animation } as unknown as Animation]
      : [];
  };
  root = createRoot(document.body.appendChild(document.createElement('div')));
  show({ isEditing: true, isOpen: true });
  await vi.waitFor(() =>
    expect(popup().contains(document.activeElement)).toBe(true),
  );
});

afterEach(() => {
  root.unmount();
  document.body.replaceChildren();
});

it('returns focus to its button when it closes', async () => {
  show({ isEditing: true, isOpen: false });
  await isClosing();
  endAnimation();
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(find('[data-slot=select-trigger]')),
  );
});

it('leaves focus alone once the user has moved on', async () => {
  show({ isEditing: true, isOpen: false });
  await isClosing();
  find('[aria-label=Field]').focus();
  // React makes both changes at once. For a moment, nothing has focus.
  show({ isEditing: false, isOpen: false });
  endAnimation();
  await vi.waitFor(() =>
    expect(document.querySelector('[aria-label=Field]')).toBeNull(),
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(document.activeElement?.textContent).toBe('Saved');
});
