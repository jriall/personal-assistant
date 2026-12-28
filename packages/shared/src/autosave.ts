export type SaveStatus =
  | { state: 'idle' | 'unsaved' | 'saving' | 'saved' }
  | { state: 'failed'; error: Error };

type Options = {
  /** The value as last saved. */
  saved: string;
  save: (value: string) => Promise<unknown>;
  /** Whether trying again without a change could work. */
  canRetry: (error: Error) => boolean;
  /** Not called again when only trying again fails. */
  onFailure: (error: Error) => void;
};

const DELAY = 1000;
const RETRY_DELAYS = [2000, 5000, 15_000, 30_000];

/**
 * Saves text a moment after it stops changing. Only one save runs at a time, so
 * an older one can never finish last. Independent of React, so that saving can
 * continue after the page showing the text has gone.
 */
export class Autosave {
  status: SaveStatus = { state: 'idle' };
  /** What the server has, as far as this knows. */
  stored: string;
  /** The same, as the editor would write it. */
  private saved: string;
  /** Reads the text to save, because working it out on every key is slow. */
  private read: (() => string) | null = null;
  /** What is being sent, until it is known to be saved. */
  private sending: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: Options) {
    this.stored = options.saved;
    this.saved = options.saved;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = () => this.status;

  get hasUnsaved() {
    return this.read !== null || this.sending !== null;
  }

  /** The newest text, whether or not it is saved. */
  get latest() {
    return this.read?.() ?? this.sending ?? this.saved;
  }

  change(read: () => string) {
    this.read = read;
    this.failures = 0;
    if (this.sending === null) this.setStatus({ state: 'unsaved' });
    this.schedule(DELAY);
  }

  /**
   * Takes a value that was loaded, and how the editor would write it. Ignored
   * while there is unsaved text.
   */
  accept(stored: string, asWritten = stored) {
    if (this.hasUnsaved) return;
    this.stored = stored;
    this.saved = asWritten;
  }

  /** Saves now if anything is unsaved. */
  flush = async (): Promise<void> => {
    clearTimeout(this.timer);
    // The save that is running saves any newer text when it finishes.
    if (this.sending !== null || !this.read) return;
    const value = this.read();
    this.read = null;
    if (value === this.saved) {
      this.setStatus({ state: 'idle' });
      return;
    }
    this.sending = value;
    this.setStatus({ state: 'saving' });
    try {
      await this.options.save(value);
    } catch (error) {
      this.sending = null;
      this.fail(value, error as Error);
      return;
    }
    this.sending = null;
    this.stored = value;
    this.saved = value;
    this.failures = 0;
    if (this.read) await this.flush();
    else this.setStatus({ state: 'saved' });
  };

  private fail(value: string, error: Error) {
    // Anything typed during the save replaces what could not be saved.
    const isNewer = this.read !== null;
    this.read ??= () => value;
    this.setStatus({ state: 'failed', error });
    if (this.failures === 0) this.options.onFailure(error);
    if (isNewer) this.schedule(DELAY);
    else if (this.options.canRetry(error)) {
      const delay = RETRY_DELAYS[this.failures] ?? RETRY_DELAYS.at(-1);
      this.failures += 1;
      this.schedule(delay);
    }
  }

  private schedule(delay: number | undefined) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private setStatus(status: SaveStatus) {
    this.status = status;
    for (const listener of this.listeners) listener();
  }
}
