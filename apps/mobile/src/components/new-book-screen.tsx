import type { Area } from '@personal-assistant/api-client';
import {
  AUTHOR_MAX,
  DESCRIPTION_MAX,
  findBookView,
  ifActive,
  statusForNewBook,
  TITLE_MAX,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { BookFields, type BookFieldValues } from '@/components/book-fields';
import { FormScreen } from '@/components/form-screen';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLeaveForm } from '@/hooks/use-leave-form';
import { areasQuery } from '@/lib/api';
import { create } from '@/lib/book-changes';

export function NewBookScreen() {
  const areas = useQuery(areasQuery);
  if (areas.data) return <BookForm areas={areas.data} />;
  return areas.error ? (
    <LoadError
      title="Could not load your areas"
      error={areas.error}
      isRetrying={areas.isFetching}
      onRetry={() => void areas.refetch()}
    />
  ) : (
    <View className="flex-1 bg-background" />
  );
}

function BookForm({ areas }: { areas: Area[] }) {
  const params = useLocalSearchParams<{ status?: string; areaId?: string }>();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<BookFieldValues>(() => {
    const areaId = ifActive(areas, params.areaId ?? null);
    return {
      status: statusForNewBook(findBookView(params.status ?? null).view),
      rating: null,
      startDate: null,
      finishDate: null,
      areaIds: areaId ? [areaId] : [],
    };
  });
  useLeaveForm({
    item: 'book',
    hasText: [title, author, description].some((text) => text.trim() !== ''),
    isCreated: isSuccess,
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    const { startDate, finishDate, ...others } = fields;
    mutate(
      create({
        ...others,
        title,
        author: author.trim() || null,
        description: description.trim() ? description : null,
        // The API fills in a date that is left out, but not one that is null.
        startDate: startDate ?? undefined,
        finishDate: (fields.status === 'read' && finishDate) || undefined,
      }),
    );
  }

  return (
    <FormScreen>
      <View className="gap-2">
        <Text className="text-sm font-medium">Title</Text>
        <Input
          autoFocus
          accessibilityLabel="Title"
          maxLength={TITLE_MAX}
          value={title}
          onChangeText={setTitle}
        />
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium">Author</Text>
        <Input
          accessibilityLabel="Author"
          autoCapitalize="words"
          maxLength={AUTHOR_MAX}
          value={author}
          onChangeText={setAuthor}
        />
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium">Description</Text>
        <Input
          multiline
          textAlignVertical="top"
          accessibilityLabel="Description"
          className="min-h-24"
          maxLength={DESCRIPTION_MAX}
          value={description}
          onChangeText={setDescription}
        />
      </View>
      <BookFields
        isNew
        values={fields}
        areas={areas}
        onChange={(changes) => setFields({ ...fields, ...changes })}
      />
      <Button
        disabled={title.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
    </FormScreen>
  );
}
