import { MediaItem } from '@/types';

/**
 * Compute the currently active slide index deterministically from epoch time
 * so all monitors/TVs display the exact same slide simultaneously.
 */
export function getSyncedSlideState(
  items: MediaItem[],
  nowMs: number
): { index: number; elapsedSec: number } {
  if (items.length <= 1) {
    return { index: 0, elapsedSec: 0 };
  }

  const durations = items.map((item) => Math.max(item.duration || 10, 2));
  const totalCycle = durations.reduce((sum, d) => sum + d, 0);

  if (totalCycle <= 0) {
    return { index: 0, elapsedSec: 0 };
  }

  const nowSec = Math.floor(nowMs / 1000);
  const posInCycle = ((nowSec % totalCycle) + totalCycle) % totalCycle;

  let accumulated = 0;
  for (let i = 0; i < items.length; i++) {
    const dur = durations[i];
    if (posInCycle < accumulated + dur) {
      return {
        index: i,
        elapsedSec: posInCycle - accumulated,
      };
    }
    accumulated += dur;
  }

  return { index: 0, elapsedSec: 0 };
}
