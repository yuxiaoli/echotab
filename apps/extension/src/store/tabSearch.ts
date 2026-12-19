import Fuse, { type FuseResultMatch, type IFuseOptions } from "fuse.js";

type Search = { keywords: string[]; looseMatch: boolean };

// Retain Fuse's actual spans, including fuzzy and extended-search matches.
// Filtering and all rendered rows share one search for a given collection/query.
export function tabSearch<T extends { id: string | number }>(options: IFuseOptions<T>) {
  const fuse = new Fuse<T>([], { ...options, includeMatches: true });
  let query: string | undefined;
  let matches = new Map<T["id"], readonly FuseResultMatch[]>();
  return {
    setCollection(items: T[]) {
      fuse.setCollection(items);
      query = undefined;
      matches.clear();
    },
    search({ keywords, looseMatch }: Search) {
      const next = (looseMatch ? "" : "'") + keywords.map((kw) => kw.trim()).join(" ");
      if (query !== next) {
        query = next;
        matches = new Map(fuse.search(next).map(({ item, matches }) => [item.id, matches ?? []]));
      }
      return matches;
    },
  };
}
