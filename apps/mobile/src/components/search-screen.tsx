import {
  noResults,
  SEARCH_HINT,
  SEARCH_MAX,
  SIMILAR_RESULTS,
  toSearch,
} from '@personal-assistant/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { ItemList } from '@/components/item-list';
import { ListHeader } from '@/components/list-header';
import { SearchResultRow } from '@/components/search-result-row';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { usePagedList } from '@/hooks/use-paged-list';
import { searchPages } from '@/lib/api';

/** Needs a connection, because the saved copy of the lists has less in it. */
export function SearchScreen() {
  const [typed, setTyped] = useState('');
  const [text, setText] = useState('');
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
        <View className="p-4">
          <Input
            role="searchbox"
            accessibilityLabel="Search"
            placeholder="Search"
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            maxLength={SEARCH_MAX}
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={() => setText(toSearch(typed)?.text ?? text)}
          />
        </View>
      </ListHeader>
      {text ? (
        // The results of the last search would look like those of this one.
        <Results key={text} text={text} />
      ) : (
        <Text className="p-4 text-muted-foreground">{SEARCH_HINT}</Text>
      )}
    </View>
  );
}

function Results({ text }: { text: string }) {
  const results = usePagedList(searchPages(text));
  return (
    <>
      {results.data?.items[0]?.isSimilar && (
        <Text role="status" className="px-4 pt-3 text-muted-foreground">
          {SIMILAR_RESULTS}
        </Text>
      )}
      <ItemList item="result" list={results} empty={noResults(text)}>
        {(result) => <SearchResultRow result={result} />}
      </ItemList>
    </>
  );
}
