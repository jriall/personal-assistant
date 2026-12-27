import { BookDetails } from '@/components/book-details';

export default async function Book({ params }: PageProps<'/books/[id]'>) {
  const { id } = await params;
  return <BookDetails id={id} />;
}
