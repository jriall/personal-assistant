import { AreaDetails } from '@/components/area-details';

export default async function Area({ params }: PageProps<'/areas/[id]'>) {
  const { id } = await params;
  return <AreaDetails id={id} />;
}
