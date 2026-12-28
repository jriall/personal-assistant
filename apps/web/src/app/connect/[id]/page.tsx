import type { Metadata } from 'next';
import { ConnectPage } from '@/components/connect-page';

export const metadata: Metadata = { title: 'Connect an app' };

export default async function Connect({ params }: PageProps<'/connect/[id]'>) {
  const { id } = await params;
  return <ConnectPage id={id} />;
}
