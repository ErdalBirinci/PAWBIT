import { useCallback } from 'react';
import { api } from './api';
import { useAsync } from './store';

export interface PetDetail {
  pet: any;
  character: { id: string; name: string; species: string; title: string; ability: { id: string; name: string; description: string }; sleep: { start: number; end: number; nocturnal: boolean }; careTips: string[] };
  habitat: { wallpaper: string; flooring: string; placed: string[] };
  equipped: string[];
  evolution: { from_stage?: string; to_stage?: string; branch?: string | null; at?: number; fromStage?: string; toStage?: string }[];
  nextEvolution: { to: string; ageH: number; level: number; care: number; friendship?: number } | null;
  ageHours: number;
  wallet: { coins: number; gems: number };
  quests: any[];
  dateKey: string;
  localHour: number;
}

/** Loads one pet's full detail and exposes care actions that keep local state in sync. */
export function usePet(petId: string) {
  const state = useAsync<PetDetail>(() => api(`/pets/${petId}`), [petId]);
  const setPetData = state.setData;

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await api<any>(`/pets/${petId}/actions`, { body });
      if (res?.pet) {
        setPetData((prev) =>
          prev
            ? {
                ...prev,
                pet: res.pet,
                wallet: res.wallet ?? prev.wallet,
                quests: res.quests ?? prev.quests,
                equipped: res.pet.equipped ?? prev.equipped,
              }
            : prev,
        );
      }
      return res;
    },
    [petId, setPetData],
  );

  const refreshPet = useCallback(async () => {
    try {
      const fresh = await api<PetDetail>(`/pets/${petId}`);
      setPetData(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, [petId, setPetData]);

  const setHabitat = useCallback(
    (habitat: PetDetail['habitat']) => setPetData((prev) => (prev ? { ...prev, habitat } : prev)),
    [setPetData],
  );

  const setEquipped = useCallback(
    (equipped: string[]) => setPetData((prev) => (prev ? { ...prev, equipped } : prev)),
    [setPetData],
  );

  return { ...state, act, refreshPet, setHabitat, setEquipped };
}
