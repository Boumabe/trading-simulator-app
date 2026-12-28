import { LEVELS } from '../data/levels';
import { useGame } from './game';

/** Ce qu'un joueur voit : une seule action au début, puis les onglets s'ouvrent avec les victoires. */
export function useReveal() {
  const game = useGame();
  const passed = LEVELS.filter((l) => (game.levels[l.id]?.stars ?? 0) >= 1).length;
  const beginner = game.choice === null || game.choice === 'debutant';
  return { focus: beginner && passed === 0, book: !beginner || passed >= 1, arena: !beginner || passed >= 3 };
}
