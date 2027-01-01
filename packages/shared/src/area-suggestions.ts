import type { Area } from '@personal-assistant/api-client';

/** How long typing must pause before asking. */
const DELAY = 600;

/** A shorter title says too little. */
const TITLE_MIN = 3;

type Options = {
  /** Asks the API, which answers with the ID of an area or null. */
  ask: (title: string) => Promise<string | null>;
  onChange: (areaId: string | null) => void;
};

/**
 * Decides when to ask for the area of a new task, and which answer to show. It
 * asks a moment after typing stops, and never shows the answer to an older title
 * once a newer one has been answered. A failure is the same as no suggestion.
 * Keeps titles in memory only, so never put one in a saved cache.
 */
export class AreaSuggestions {
  /** The ID of the suggested area. */
  areaId: string | null = null;
  private answered: { title: string; areaId: string | null } | null = null;
  /** The title that is waiting for typing to stop, or for an answer. */
  private pending: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: Options) {}

  /**
   * Call this whenever the form changes. `isWanted` is false once a project or
   * area has been chosen, and then nothing is sent or shown.
   */
  update(typed: string, isWanted: boolean) {
    const title = typed.trim();
    if (!isWanted || title.length < TITLE_MIN) {
      this.stop();
      this.show(null);
    } else if (title === this.answered?.title) {
      this.stop();
      this.show(this.answered.areaId);
    } else if (title !== this.pending) {
      // The last suggestion stays until this one is answered.
      this.stop();
      this.pending = title;
      this.timer = setTimeout(() => void this.ask(title), DELAY);
    }
  }

  /** Ignores any answer that has not arrived. */
  stop() {
    clearTimeout(this.timer);
    this.pending = null;
  }

  private async ask(title: string) {
    const areaId = await this.options.ask(title).catch(() => null);
    if (this.pending !== title) return;
    // Also stops the timer, which runs again if the title was changed and then
    // changed back before this answer.
    this.stop();
    this.answered = { title, areaId };
    this.show(areaId);
  }

  private show(areaId: string | null) {
    if (areaId === this.areaId) return;
    this.areaId = areaId;
    this.options.onChange(areaId);
  }
}

/** Nothing if this copy of the areas does not have it, or it has been archived. */
export const findSuggestedArea = (areas: Area[], id: string | null) =>
  areas.find((area) => area.id === id && !area.archivedAt);

export const SUGGESTED = 'Suggested:';

export const suggestedAreaLabel = ({ name }: Pick<Area, 'name'>) =>
  `${SUGGESTED} ${name}`;

/** What screen readers call the button. */
export const acceptAreaLabel = ({ name }: Pick<Area, 'name'>) =>
  `Use suggested area, ${name}`;
