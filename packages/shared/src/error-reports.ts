/** The parts of a Sentry event that matter here. */
interface ReportedEvent {
  exception?: { values?: ReportedException[] };
  contexts?: Record<string, Record<string, unknown> | undefined>;
}

interface ReportedException {
  type?: string;
  value?: string;
  mechanism?: { type: string; handled?: boolean };
  stacktrace?: { frames?: object[] };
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
 * JavaScript writes these messages itself, about the code. Others can repeat
 * what the user wrote, such as when a reply is not valid JSON.
 */
const TYPES_WITH_SAFE_MESSAGES = ['TypeError', 'ReferenceError', 'RangeError'];

const pick = (from: object, keys: string[]) =>
  Object.fromEntries(
    Object.entries(from).filter(
      ([key, value]) => keys.includes(key) && value !== undefined,
    ),
  );

const toPrivateException = ({
  type,
  value,
  mechanism,
  stacktrace,
}: ReportedException): ReportedException => ({
  type,
  value: TYPES_WITH_SAFE_MESSAGES.includes(type ?? '')
    ? value
    : 'Message left out',
  ...(mechanism && {
    mechanism: { type: mechanism.type, handled: mechanism.handled },
  }),
  ...(stacktrace && {
    stacktrace: {
      frames: stacktrace.frames?.map((frame) => pick(frame, KEPT_FRAME_FIELDS)),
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
