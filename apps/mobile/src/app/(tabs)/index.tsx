import { colors, spacing } from '@meurole/brand';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { EventCard } from '@/components/event-card';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Wordmark } from '@/components/wordmark';
import { api, errorMessageOf, unwrap } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';

const PAGE_SIZE = 20;

export default function ExploreScreen() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const catalog = useInfiniteQuery({
    queryKey: ['catalog', debouncedSearch],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/catalog/events', {
          params: {
            query: {
              page: pageParam,
              pageSize: PAGE_SIZE,
              ...(debouncedSearch ? { search: debouncedSearch } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.total ? lastPage.page + 1 : undefined,
  });

  const events = catalog.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen refreshing={catalog.isRefetching} onRefresh={() => catalog.refetch()}>
      <View style={styles.header}>
        <Wordmark />
        <AppText variant="hero">Encontre seu próximo rolê</AppText>
      </View>

      <TextField
        label="Buscar"
        placeholder="Nome do evento"
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
        autoCorrect={false}
      />

      {catalog.isPending ? <ActivityIndicator color={colors.holofote} /> : null}
      {catalog.isError ? <MessageBox message={errorMessageOf(catalog.error)} /> : null}

      {catalog.isSuccess && events.length === 0 ? (
        <EmptyState
          title={debouncedSearch ? 'Nada encontrado' : 'Nenhum evento à venda'}
          description={
            debouncedSearch
              ? 'Tente outro nome ou limpe a busca.'
              : 'Quando uma produtora publicar um evento, ele aparece aqui.'
          }
        />
      ) : null}

      <View style={styles.list}>
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </View>

      {catalog.hasNextPage ? (
        <Button
          label="Carregar mais"
          variant="quiet"
          loading={catalog.isFetchingNextPage}
          onPress={() => catalog.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.three },
  list: { gap: spacing.four },
});
