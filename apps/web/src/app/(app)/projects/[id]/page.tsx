import { ProjectDetails } from '@/components/project-details';

export default async function Project({ params }: PageProps<'/projects/[id]'>) {
  const { id } = await params;
  return <ProjectDetails id={id} />;
}
