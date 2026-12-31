import { useQuery } from '@tanstack/react-query';
import { useToday } from '@/hooks/use-today';
import { getMorningBriefing } from '@/lib/api';

/** Loaded apart from the rest of the homepage, because Claude may be writing it. */
export const useMorningBriefing = () =>
  useQuery({
    // So that yesterday's is not shown while today's loads.
    queryKey: ['morning-briefing', useToday()],
    queryFn: getMorningBriefing,
    // It would only keep the placeholder there for longer.
    retry: false,
  });
