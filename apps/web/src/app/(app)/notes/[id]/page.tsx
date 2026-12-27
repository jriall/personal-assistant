import { NoteDetails } from '@/components/note-details';

export default async function Note({ params }: PageProps<'/notes/[id]'>) {
  const { id } = await params;
  return <NoteDetails id={id} />;
}
