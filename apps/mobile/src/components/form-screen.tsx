import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** A screen that scrolls, and stays clear of the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-background"
    >
      <ScrollView
        // A tap on a button works even while the keyboard is open.
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-6 p-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
