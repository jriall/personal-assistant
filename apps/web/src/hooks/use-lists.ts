import { useQuery } from '@tanstack/react-query';
import { listAreas, listProjects } from '@/lib/api';

export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: listProjects });

export const useAreas = () =>
  useQuery({ queryKey: ['areas'], queryFn: listAreas });
