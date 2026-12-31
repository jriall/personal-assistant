/** What a phone is told. Never put what the user wrote in one. */
export interface PushMessage {
  title: string;
  /** Which of the phone's notification settings it follows. */
  category: 'habits' | 'birthdays';
  /** What tapping it opens. Older apps open the homepage for a new one. */
  screen: 'habits' | 'home';
  /** A later message with the same tag replaces it. */
  tag: string;
  /** Not shown after this, if the phone was offline until then. */
  expiresAt: Date;
}
