'use client';

import { RequestError } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { AreaLinks } from '@/components/area-links';
import {
  ArchiveBookButton,
  AuthorCell,
  BookAreasCell,
  BookStatusCell,
  BookTitleCell,
  FinishDateCell,
  RatingCell,
  StartDateCell,
} from '@/components/book-cells';
import { Description } from '@/components/description';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import { useAreas } from '@/hooks/use-lists';
import { getBook } from '@/lib/api';

export function BookDetails({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ['books', id],
    queryFn: () => getBook(id),
  });
  const areas = useAreas();
  const book = query.data;

  if (book && areas.data) {
    return (
      <DetailsPage
        item="book"
        name={book.title}
        title={<BookTitleCell book={book} className="font-semibold" />}
        times={book}
        archiveButton={<ArchiveBookButton book={book} />}
        properties={
          <>
            <Property name="Author">
              <AuthorCell book={book} />
            </Property>
            <Property name="Status">
              <BookStatusCell book={book} />
            </Property>
            <Property name="Rating">
              <RatingCell book={book} />
            </Property>
            <Property name="Started">
              <StartDateCell book={book} />
            </Property>
            <Property name="Finished">
              <FinishDateCell book={book} />
            </Property>
            <Property name="Areas">
              <BookAreasCell book={book} areas={areas.data} />
              <AreaLinks ids={book.areaIds} areas={areas.data} />
            </Property>
          </>
        }
      >
        <Description kind="book" item={book} />
      </DetailsPage>
    );
  }
  // An address that is not an ID at all is a bad request.
  if (
    query.error instanceof RequestError &&
    [400, 404].includes(query.error.status)
  ) {
    return <NotFound item="book" />;
  }
  const queries = [query, areas];
  return queries.some(({ error }) => error) ? (
    <>
      <TabTitle item="book" />
      <LoadError title="Could not load the book" queries={queries} />
    </>
  ) : (
    <DetailsSkeleton item="book" />
  );
}
