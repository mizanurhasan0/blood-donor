/** How many of the newest published requests are considered when picking the home page hero. */
export const HOME_POOL = 12;
/** Requests shown under the hero. */
export const HOME_MORE = 4;

/**
 * The home page set: one featured request plus up to {@link HOME_MORE} more. The featured one is
 * the newest urgent request (or simply the newest, when none is urgent); the rest follow newest
 * first. `items` must already be newest first.
 */
export function pickHomeRequests<T extends { urgency: string }>(items: T[], more = HOME_MORE) {
  const hero = items.find((item) => item.urgency === "urgent") ?? items[0];
  if (!hero) return { hero: null, more: [] as T[] };
  return { hero, more: items.filter((item) => item !== hero).slice(0, more) };
}
