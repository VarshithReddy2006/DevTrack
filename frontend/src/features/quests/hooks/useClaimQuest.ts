import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../lib/queryClient';
import { questsService } from '../services/questsService';

export function useClaimQuest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (questId: string) => questsService.claim(questId),
    // A rejected claim is terminal for this click (404/409/429/5xx): replaying it would only
    // delay the banner, and the card stays enabled so the user can retry deliberately.
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.quests.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.xp.current }),
      ]);
    },
  });
}
