import { DarkTheme } from 'expo-router';

/** For the parts of navigation that take colours rather than class names. */
export const colors = {
  background: '#1c1b1a',
  foreground: '#ece4d3',
  card: '#262422',
  muted: '#36322c',
  accent: '#403a32',
  border: '#474138',
  primary: '#c8963e',
  primaryForeground: '#1c1b1a',
  input: '#81765f',
  ring: '#c8963e',
  mutedForeground: '#b3a895',
  destructive: '#f19c8a',
  green: '#8fcb95',
  topBar: '#100f0e',
};

/**
 * What navigation draws by itself, such as behind a screen that is opening. Its
 * default is light, which would flash between screens.
 */
export const navigationTheme: typeof DarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.topBar,
    text: colors.foreground,
    border: colors.border,
  },
};

export const headerOptions = {
  headerStyle: { backgroundColor: colors.topBar },
  headerTintColor: colors.primary,
};
