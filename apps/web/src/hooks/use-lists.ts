import { useQuery } from '@tanstack/react-query';
import { listAllAreas, listAllBirthdays, listAllProjects } from '@/lib/api';

/** Every project, to show names and choices. Tables load a page at a time. */
export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: listAllProjects });

/** Every area, to show names and choices. */
export const useAreas = () =>
  useQuery({ queryKey: ['areas'], queryFn: listAllAreas });

/** Every birthday, to find one by its ID. */
export const useBirthdays = () =>
  useQuery({ queryKey: ['birthdays'], queryFn: listAllBirthdays });
