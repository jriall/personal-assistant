import { PortalHost } from '@rn-primitives/portal';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { createContext, useId, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Where a field can show its toolbar: below the form, above the keyboard. */
export const ToolbarHostContext = createContext<string | undefined>(undefined);

/** A screen that scrolls, and stays clear of the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const toolbarHost = useId();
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
        <ToolbarHostContext value={toolbarHost}>{children}</ToolbarHostContext>
      </ScrollView>
      <PortalHost name={toolbarHost} />
    </KeyboardAvoidingView>
  );
}
