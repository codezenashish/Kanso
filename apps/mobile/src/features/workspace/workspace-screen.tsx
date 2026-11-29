import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function WorkspaceScreen() {
  return (
    <View className="flex-1 bg-paper-light dark:bg-paper-dark">
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView className="flex-1">
          <View className="mx-auto w-full max-w-xl px-6 pb-12 pt-6">
            <View className="border-b border-rule-light pb-4 dark:border-rule-dark">
              <Text className="text-lg font-semibold text-ink-light dark:text-ink-dark">
                Kanso
              </Text>
            </View>
            <Text accessibilityRole="header" className="mt-12 text-4xl font-semibold text-ink-light dark:text-ink-dark">
              Workspace
            </Text>
            <Text className="mt-3 text-base leading-6 text-muted-light dark:text-muted-dark">
              Your notes and folders will appear here.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
