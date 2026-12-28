import AsyncStorage from '@react-native-async-storage/async-storage';
import { track } from './analytics';

export type Step = 'tuto_done' | 'guided_start' | 'guided_done' | 'level1_start' | 'unlocked';

/** Compte chaque étape du premier parcours une seule fois par appareil. */
export async function step(v: Step): Promise<void> {
  try {
    if (await AsyncStorage.getItem(`simtra_step_${v}`)) return;
    await AsyncStorage.setItem(`simtra_step_${v}`, '1');
    track({ e: 'step', v });
  } catch { /* stockage indisponible : on ne compte pas plutôt que de compter en double */ }
}
