/** Auth-file search and sorting helpers, kept React-free for direct tests. */

import type { AuthFileItem } from '@/types';
import { getAuthFileRefreshKey } from './manualRefresh';
import { isRuntimeOnlyAuthFile } from './constants';
import type { AuthFilesSortMode, AuthFilesEnabledFilter, AuthFilesHealthFilter } from './uiState';
import { sortAuthFiles } from '@/features/authFiles/sort';
export { sortAuthFiles } from './sort';
import { isPluginQuotaFile, normalizeQuotaProviderKey, resolveAuthProvider } from '@/utils/quota';
import {
  QUOTA_PROVIDER_TYPES,
  getAuthFileStatusMessage,
  normalizeProviderKey,
  type AuthFileQuotaFilter,
  type QuotaProviderType,
} from './constants';

const escapeWildcardSearchSegment = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Use substring matching unless the query contains an explicit wildcard. */
export const buildWildcardSearch = (value: string): RegExp | null => {
  if (!value.includes('*')) return null;
  const pattern = value.split('*').map(escapeWildcardSearchSegment).join('.*');
  return new RegExp(pattern, 'i');
};

/** “全部”展示每张受支持卡片自己的额度；指定提供商时只展示匹配的额度。 */
export const resolveAuthFileQuotaType = (
  file: AuthFileItem,
  filter: AuthFileQuotaFilter
): QuotaProviderType | null => {
  if (!filter) return null;

  const provider = resolveAuthProvider(file);
  if (isPluginQuotaFile(file)) {
    if (filter !== 'all' && filter !== 'plugin' && provider !== filter) return null;
    return 'plugin';
  }
  if (QUOTA_PROVIDER_TYPES.has(provider as QuotaProviderType)) {
    if (filter !== 'all' && provider !== normalizeQuotaProviderKey(filter)) return null;
    return provider as QuotaProviderType;
  }

  return null;
};

const matchesField = (value: unknown, needle: string, wildcard: RegExp | null): boolean => {
  if (value === null || value === undefined || value === '') return false;
  const content = String(value);
  return wildcard ? wildcard.test(content) : content.toLowerCase().includes(needle);
};

const matchesAuthFileSearchPrepared = (
  file: AuthFileItem,
  needle: string,
  wildcard: RegExp | null
): boolean => {
  if (!needle) return true;
  return (
    matchesField(file.name, needle, wildcard) ||
    matchesField(file.type, needle, wildcard) ||
    matchesField(file.provider, needle, wildcard) ||
    matchesField(file.email, needle, wildcard) ||
    matchesField(file.projectId, needle, wildcard) ||
    matchesField(file.note, needle, wildcard) ||
    matchesField(file.authIndex, needle, wildcard) ||
    matchesField(file.status, needle, wildcard) ||
    matchesField(getAuthFileStatusMessage(file), needle, wildcard)
  );
};

/**
 * Search operational metadata but never `account`, which may contain an API key.
 */
export const matchesAuthFileSearch = (
  file: AuthFileItem,
  term: string,
  wildcard: RegExp | null
): boolean => matchesAuthFileSearchPrepared(file, term.toLowerCase(), wildcard);

/**
 * Freeze filtered deletion to the visible persistent snapshot, then intersect
 * it with the latest inventory so stale or newly added files cannot leak in.
 */
export const resolveAuthFileDeleteTargets = (
  files: AuthFileItem[],
  filteredNames: string[]
): string[] => {
  const requested = new Set(filteredNames);
  return files
    .filter((file) => requested.has(file.name) && !isRuntimeOnlyAuthFile(file))
    .map((file) => file.name);
};

export const filterAuthFilesByHealthAndEnabled = (
  files: AuthFileItem[],
  healthFilter: AuthFilesHealthFilter,
  enabledFilter: AuthFilesEnabledFilter,
  getProblemMessage: (file: AuthFileItem) => string
): AuthFileItem[] =>
  files.filter((file) => {
    const hasProblem = Boolean(getProblemMessage(file));
    if (healthFilter === 'problem' && !hasProblem) return false;
    if (healthFilter === 'normal' && hasProblem) return false;
    if (enabledFilter === 'enabled' && file.disabled === true) return false;
    if (enabledFilter === 'disabled' && file.disabled !== true) return false;
    return true;
  });

/** Resolve an exact filtered snapshot for a status change without touching runtime-only files. */
export const resolveAuthFileStatusTargets = (
  files: AuthFileItem[],
  manualRefreshing: Record<string, boolean>,
  targetDisabled: boolean
): string[] =>
  files
    .filter(
      (file) =>
        !isRuntimeOnlyAuthFile(file) &&
        manualRefreshing[getAuthFileRefreshKey(file)] !== true &&
        (file.disabled === true) === targetDisabled
    )
    .map(getAuthFileRefreshKey);
export function getAuthFileListResults(
  statusMatches: AuthFileItem[],
  provider: string,
  search: string,
  sortMode: AuthFilesSortMode
) {
  const wildcard = buildWildcardSearch(search);
  const needle = search.toLowerCase();
  const matches = statusMatches.filter((file) => {
    const type = normalizeProviderKey(String(file.type ?? file.provider ?? ''));
    return (
      (provider === 'all' || type === provider) &&
      matchesAuthFileSearchPrepared(file, needle, wildcard)
    );
  });
  const sorted = sortAuthFiles(matches, sortMode);
  const selectableNames = sorted
    .filter((file) => !isRuntimeOnlyAuthFile(file))
    .map((file) => file.name);
  return { sorted, selectableNames };
}
