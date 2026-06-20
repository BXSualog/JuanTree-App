import type { ApiTree } from "./api";

export interface TreeScanPayload {
  tag?: string;
  treeId?: string;
}

export function normalizeTreeTagInput(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return "";
  if (/^JT-\d+$/.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/^JT-?/, "");
  if (/^\d+$/.test(digits)) {
    return `JT-${digits.padStart(4, "0")}`;
  }
  return trimmed;
}

function matchesTree(tree: ApiTree, query: string, normalizedTag: string): boolean {
  const lowerQuery = query.toLowerCase();
  const tag = tree.tag.toLowerCase();
  const species = tree.species.toLowerCase();
  const plot = tree.plot.toLowerCase();

  if (normalizedTag && tag === normalizedTag.toLowerCase()) return true;
  if (tag.includes(lowerQuery)) return true;
  if (species.includes(lowerQuery)) return true;
  if (plot.includes(lowerQuery)) return true;

  if (normalizedTag) {
    const numeric = normalizedTag.replace(/^JT-0*/, "");
    if (numeric && tag.replace(/^jt-0*/i, "") === numeric) return true;
  }

  return false;
}

export function filterTreesByQuery(trees: ApiTree[], query: string, limit = 12): ApiTree[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const normalizedTag = normalizeTreeTagInput(trimmed);
  const matches = trees.filter((tree) => matchesTree(tree, trimmed, normalizedTag));

  matches.sort((a, b) => {
    const aExact = a.tag.toUpperCase() === normalizedTag ? 0 : 1;
    const bExact = b.tag.toUpperCase() === normalizedTag ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;

    const aPrefix = a.tag.toLowerCase().startsWith(trimmed.toLowerCase()) ? 0 : 1;
    const bPrefix = b.tag.toLowerCase().startsWith(trimmed.toLowerCase()) ? 0 : 1;
    if (aPrefix !== bPrefix) return aPrefix - bPrefix;

    return a.tag.localeCompare(b.tag);
  });

  return matches.slice(0, limit);
}

export function findExactTreeByQuery(trees: ApiTree[], query: string): ApiTree | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const normalizedTag = normalizeTreeTagInput(trimmed);
  return trees.find((tree) => tree.tag.toUpperCase() === normalizedTag) ?? null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseTreeTagFromScanPayload(raw: string): TreeScanPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { tag?: string; treeId?: string; id?: string };
      const tag = parsed.tag?.trim();
      const treeId = parsed.treeId?.trim() || parsed.id?.trim();
      if (tag || treeId) return { tag, treeId };
    } catch {
      // Fall through to other parsers.
    }
  }

  const urlTagMatch = trimmed.match(/(?:[?&]tag=|\/tree\/)([^/?&#]+)/i);
  if (urlTagMatch?.[1]) {
    const value = decodeURIComponent(urlTagMatch[1]);
    if (UUID_PATTERN.test(value)) return { treeId: value };
    return { tag: value };
  }

  const schemeMatch = trimmed.match(/^juantreeph:\/\/tree\/([^/?#]+)/i);
  if (schemeMatch?.[1]) {
    const value = decodeURIComponent(schemeMatch[1]);
    if (UUID_PATTERN.test(value)) return { treeId: value };
    return { tag: value };
  }

  if (UUID_PATTERN.test(trimmed)) {
    return { treeId: trimmed };
  }

  if (/^JT-?\d+$/i.test(trimmed) || /^\d+$/.test(trimmed)) {
    return { tag: trimmed };
  }

  return { tag: trimmed };
}

export function findTreeFromScanPayload(
  trees: ApiTree[],
  payload: TreeScanPayload,
): ApiTree | null {
  if (payload.treeId) {
    return trees.find((tree) => tree.id === payload.treeId) ?? null;
  }
  if (payload.tag) {
    return findExactTreeByQuery(trees, payload.tag);
  }
  return null;
}
