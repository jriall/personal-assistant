import { BirthdayDetails } from '@/components/birthday-details';

export default async function Birthday({
  params,
}: PageProps<'/birthdays/[id]'>) {
  const { id } = await params;
  return <BirthdayDetails id={id} />;
}
