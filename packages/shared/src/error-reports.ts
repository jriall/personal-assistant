/** The parts of a Sentry event that matter here. */
interface ReportedEvent {
  exception?: { values?: ReportedException[] };
  contexts?: Record<string, Record<string, unknown> | undefined>;
}

interface ReportedException {
  type?: string;
  value?: string;
  mechanism?: { type: string; handled?: boolean };
  stacktrace?: { frames?: ReportedFrame[] };
}

interface ReportedFrame {
  filename?: string;
  abs_path?: string;
}

/** What identifies a build and where it runs, but not who uses it. */
const KEPT_FIELDS = [
  'event_id',
  'timestamp',
  'level',
  'platform',
  'environment',
  'release',
  'dist',
  'sdk',
  'debug_meta', // links the error to the build's source maps
  'type',
];

const KEPT_CONTEXTS: Record<string, string[]> = {
  app: ['app_version', 'app_build'],
  device: ['manufacturer', 'model'],
  os: ['name', 'version'],
};

const KEPT_FRAME_FIELDS = [
  'filename',
  'abs_path',
  'function',
  'module',
  'lineno',
  'colno',
  'in_app',
  'platform',
  'instruction_addr',
  'addr_mode',
];

/**
 * The parts of JavaScript's own messages that are always the same. The rest can
 * repeat what the user wrote, as in "Buy milk is not a function".
 */
const SAFE_PHRASES = [
  'of undefined',
  'of null',
  'is not a function',
  'is not a constructor',
  'is not iterable',
  'is not defined',
  'Maximum call stack size exceeded',
  'Invalid time value',
  'Invalid array length',
];

const toPrivateMessage = (message = '') => {
  const phrase = SAFE_PHRASES.find((safe) => message.includes(safe));
  return phrase ? `… ${phrase}` : 'Message left out';
};

/** A page's address can hold filters or a search, after its path. */
const withoutQuery = (address: unknown) =>
  typeof address === 'string' ? address.replace(/[?#].*$/s, '') : undefined;

const pick = (from: object, keys: string[]) =>
  Object.fromEntries(
    Object.entries(from).filter(
      ([key, value]) => keys.includes(key) && value !== undefined,
    ),
  );

const toPrivateFrame = (frame: ReportedFrame): ReportedFrame =>
  pick(
    {
      ...frame,
      // When an error does not say where it happened, this is the page.
      filename: withoutQuery(frame.filename),
      abs_path: withoutQuery(frame.abs_path),
    },
    KEPT_FRAME_FIELDS,
  );

const toPrivateException = ({
  type,
  value,
  mechanism,
  stacktrace,
}: ReportedException): ReportedException => ({
  type,
  value: toPrivateMessage(value),
  ...(mechanism && {
    mechanism: { type: mechanism.type, handled: mechanism.handled },
  }),
  ...(stacktrace && {
    stacktrace: {
      frames: stacktrace.frames?.map(toPrivateFrame),
    },
  }),
});

/**
 * Copies only what is known to hold nothing personal, so that anything Sentry
 * adds to its events in future is left out too.
 */
export function toPrivateReport<Event extends object>(event: Event): Event {
  const { exception, contexts = {} } = event as ReportedEvent;
  return {
    ...pick(event, KEPT_FIELDS),
    ...(exception && {
      exception: { values: exception.values?.map(toPrivateException) },
    }),
    contexts: Object.fromEntries(
      Object.entries(KEPT_CONTEXTS).flatMap(([name, keys]) => {
        const context = contexts[name];
        return context ? [[name, pick(context, keys)]] : [];
      }),
    ),
  } as Event;
}
