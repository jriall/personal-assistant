import { useQuery } from '@tanstack/react-query';
import { listAreas, listProjects } from '@/lib/api';

/** Every project, to show names and choices. Lists on a page ask for less. */
export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: () => listProjects() });

/** Every area, to show names and choices. */
export const useAreas = () =>
  useQuery({ queryKey: ['areas'], queryFn: () => listAreas() });
