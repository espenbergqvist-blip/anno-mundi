/**
 * Which of the painted pieces of ground the flat map lets go of. `order` names those kept, the one
 * used longest ago first; what goes is taken out of it and returned.
 *
 * Speed pass 5: none goes that is `needed` now, nor the newest, which is about to be shown. A big
 * screen may need more than `limit`: then they are all kept. (The newest was thrown away as soon as
 * it was painted when all the others were needed, and the map stopped at the destroyed picture.)
 */
export function surplus(
  order: string[],
  limit: number,
  needed: (key: string) => boolean,
): string[] {
  const gone: string[] = [];
  for (let i = 0; order.length > limit && i < order.length - 1;)
    if (needed(order[i]!)) i++;
    else gone.push(...order.splice(i, 1));
  return gone;
}
