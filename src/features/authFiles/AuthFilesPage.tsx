import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useInterval } from '@/hooks/useInterval';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useRevealOnScroll } from '@/hooks/motion';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { StackedColumns } from '@/components/ui/StackedColumns';
import { readCardLayout, writeCardLayout, type CardLayout } from '@/components/ui/cardLayout';
import { copyToClipboard } from '@/utils/clipboard';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import {
  clampCardPageSize,
  getTypeLabel,
  isRuntimeOnlyAuthFile,
  normalizeProviderKey,
  QUOTA_PROVIDER_TYPES,
  type AuthFileQuotaFilter,
  type QuotaProviderType,
  type ResolvedTheme,
} from '@/features/authFiles/constants';
import { apiClient } from '@/services/api/client';
import { CredentialRecoveryDialog } from './components/CredentialRecoveryDialog';
import { AuthFileCard } from '@/features/authFiles/components/AuthFileCard';
import { AuthFileDetailsSheet } from '@/features/authFiles/components/AuthFileDetailsSheet';
import { getAuthFileRefreshKey } from '@/features/authFiles/manualRefresh';
import { AuthFileRefreshResults } from '@/features/authFiles/components/AuthFileRefreshResults';
import { AuthFileModelsModal } from '@/features/authFiles/components/AuthFileModelsModal';
import { AuthFilesImportOptionsModal } from '@/features/authFiles/components/AuthFilesImportOptionsModal';
import { AuthFilesToolbar } from '@/features/authFiles/components/AuthFilesToolbar';
import { BatchActionBar } from '@/features/authFiles/components/BatchActionBar';
import { ModelRulesEntry } from '@/features/authFiles/components/ModelRulesEntry';
import { ProviderTabs } from '@/features/authFiles/components/ProviderTabs';
import { VaultHeader } from '@/features/authFiles/components/VaultHeader';
import { VaultPulse } from '@/features/authFiles/components/VaultPulse';
import { invalidateAuthFileDerivedCaches } from '@/features/authFiles/cacheInvalidation';
import {
  buildWildcardSearch,
  filterAuthFilesByHealthAndEnabled,
  matchesAuthFileSearch,
  resolveAuthFileDeleteTargets,
  resolveAuthFileStatusTargets,
  sortAuthFiles,
} from '@/features/authFiles/logic';
import { useAuthFilesData } from '@/features/authFiles/hooks/useAuthFilesData';
import { useModelCatalogSync } from '@/features/authFiles/hooks/useModelCatalogSync';
import { useAuthFilesModels } from '@/features/authFiles/hooks/useAuthFilesModels';
import { useAuthFilesOauth } from '@/features/authFiles/hooks/useAuthFilesOauth';
import { buildModelRulesPath } from '@/features/authFiles/modelRules/useModelRulesRoute';
import type { ModelRulesKind } from '@/features/authFiles/modelRules/useModelRulesData';
import { useAuthFilesPrefixProxyEditor } from '@/features/authFiles/hooks/useAuthFilesPrefixProxyEditor';
import { useAuthFilesStatusBarCache } from '@/features/authFiles/hooks/useAuthFilesStatusBarCache';
import {
  AUTH_FILES_CARD_LAYOUT_KEY,
  isAuthFilesSortMode,
  isAuthFilesErrorTypeFilter,
  isAuthFilesSuccessCountFilter,
  isAuthFilesCodexPlanFilter,
  normalizeAuthFilesSortMode,
  readAuthFilesUiState,
  readPersistedAuthFilesCompactMode,
  resolveAuthFilesFilterState,
  writeAuthFilesUiState,
  writePersistedAuthFilesCompactMode,
  type AuthFilesEnabledFilter,
  type AuthFilesHealthFilter,
  type AuthFilesSortMode,
  type AuthFilesErrorTypeFilter,
  type AuthFilesSuccessCountFilter,
  type AuthFilesCodexPlanFilter,
} from '@/features/authFiles/uiState';
import { useAuthStore, useNotificationStore, useQuotaStore, useThemeStore } from '@/stores';
import type { AuthFileItem } from '@/types';
import { classifyAuthFileErrorType, resolveAuthFileProblemMessage } from './errorType';
import { filterAuthFilesBySuccessCount } from './successFilter';
import { isCodexFile, matchesCodexPlanFilterValue } from '@/utils/quota';
import { QUOTA_ADAPTERS } from '@/features/quota/providers';
import type { QuotaStore } from '@/features/quota/providers/types';
import styles from './AuthFilesPage.module.scss';

const DEFAULT_REGULAR_PAGE_SIZE = 9;
const DEFAULT_COMPACT_PAGE_SIZE = 12;
const SKELETON_CARD_COUNT = 6;
/** Total first-paint card entrance budget, aligned with useRevealGroup. */
const CARD_ENTRANCE_BUDGET_MS = 360;

export function AuthFilesPage() {
  const { t } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const antigravityQuota = useQuotaStore((state) => state.antigravityQuota);
  const claudeQuota = useQuotaStore((state) => state.claudeQuota);
  const codexQuota = useQuotaStore((state) => state.codexQuota);
  const kimiQuota = useQuotaStore((state) => state.kimiQuota);
  const xaiQuota = useQuotaStore((state) => state.xaiQuota);
  const resolvedTheme: ResolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const pageTransitionLayer = usePageTransitionLayer();
  const isCurrentLayer = pageTransitionLayer ? pageTransitionLayer.status === 'current' : true;
  const navigate = useNavigate();

  const [recoveryTarget, setRecoveryTarget] = useState<{ key: string; revision: number } | null>(
    null
  );
  const closeRecovery = useCallback(() => setRecoveryTarget(null), []);
  const [filter, setFilter] = useState<'all' | string>('all');
  const [healthFilter, setHealthFilter] = useState<AuthFilesHealthFilter>('all');
  const [enabledFilter, setEnabledFilter] = useState<AuthFilesEnabledFilter>('all');
  const [errorTypeFilter, setErrorTypeFilter] = useState<AuthFilesErrorTypeFilter>('all');
  const [successCountFilter, setSuccessCountFilter] = useState<AuthFilesSuccessCountFilter>('all');
  const [codexPlanFilter, setCodexPlanFilter] = useState<AuthFilesCodexPlanFilter>('all');
  const [showQuotaDetails, setShowQuotaDetails] = useState(false);
  const [layout, setLayout] = useState<CardLayout>('even');
  // Compact is the page's existing compact card; it keeps its own page size.
  const compactMode = layout === 'compact';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSizeByMode, setPageSizeByMode] = useState({
    regular: DEFAULT_REGULAR_PAGE_SIZE,
    compact: DEFAULT_COMPACT_PAGE_SIZE,
  });
  const [pageSizeInput, setPageSizeInput] = useState('9');
  const [sortMode, setSortMode] = useState<AuthFilesSortMode>('default');
  const [uiStateHydrated, setUiStateHydrated] = useState(false);

  const {
    modelsModalOpen,
    modelsLoading,
    modelsList,
    modelsFileName,
    modelsFileType,
    modelsError,
    showModels,
    closeModelsModal,
    invalidateModels,
  } = useAuthFilesModels();

  const { syncingModelCatalog, syncModelCatalog } = useModelCatalogSync(() => {
    invalidateModels();
    if (modelsModalOpen) {
      void showModels({ name: modelsFileName, type: modelsFileType });
    }
  });

  const invalidateDerivedCaches = useCallback(
    (names?: string[]) => invalidateAuthFileDerivedCaches(invalidateModels, names),
    [invalidateModels]
  );

  const {
    files,
    filesRevision,
    selectedFiles,
    loading,
    refreshing,
    error,
    uploading,
    deleting,
    deletingAll,
    statusUpdating,
    manualRefreshing,
    refreshingAllCredentials,
    refreshResults,
    closeRefreshResults,
    handleRefreshAllCredentials,
    cooldownResetting,
    batchStatusUpdating,
    importOptionsOpen,
    fileInputRef,
    loadFiles,
    handleUploadClick,
    handleImportOptionsClose,
    handleImportFileSelect,
    handleFileChange,
    handleDelete,
    handleDownload,
    handleManualRefresh,
    handleCooldownReset,
    handleStatusToggle,
    toggleSelect,
    selectAllVisible,
    invertVisibleSelection,
    deselectAll,
    batchDownload,
    batchSetStatus,
    batchDelete,
  } = useAuthFilesData({ onFilesMutated: invalidateDerivedCaches });

  const recoveryFile =
    recoveryTarget?.revision === apiClient.getConnectionRevision()
      ? files.find((file) => getAuthFileRefreshKey(file) === recoveryTarget.key)
      : undefined;
  const statusBarCache = useAuthFilesStatusBarCache(files);

  const { excluded, excludedError, modelAlias, modelAliasError, loadExcluded, loadModelAlias } =
    useAuthFilesOauth();

  const {
    prefixProxyEditor,
    prefixProxyUpdatedText,
    prefixProxyDirty,
    openPrefixProxyEditor,
    closePrefixProxyEditor,
    handlePrefixProxyChange,
    handlePrefixProxySave,
  } = useAuthFilesPrefixProxyEditor({
    disableControls: connectionStatus !== 'connected' || refreshingAllCredentials,
    loadFiles,
    onFilesMutated: invalidateDerivedCaches,
  });

  const disableControls = connectionStatus !== 'connected' || refreshingAllCredentials;
  const normalizedFilter = normalizeProviderKey(String(filter));
  const quotaFilterType: QuotaProviderType | null = QUOTA_PROVIDER_TYPES.has(
    normalizedFilter as QuotaProviderType
  )
    ? (normalizedFilter as QuotaProviderType)
    : null;
  const activeQuotaFilter: AuthFileQuotaFilter =
    normalizedFilter === 'all' ? 'all' : (quotaFilterType ?? normalizedFilter) || null;
  const pageSize = compactMode ? pageSizeByMode.compact : pageSizeByMode.regular;
  const problemOnly = healthFilter === 'problem';
  const disabledOnly = enabledFilter === 'disabled';
  const enabledOnly = enabledFilter === 'enabled';

  /* ---------- uiState hydration and persistence (legacy localStorage key/shape) ---------- */

  useEffect(() => {
    const persistedCompactMode = readPersistedAuthFilesCompactMode();
    let compactFallback = persistedCompactMode === true;

    const persisted = readAuthFilesUiState();
    if (persisted) {
      if (typeof persisted.filter === 'string' && persisted.filter.trim()) {
        setFilter(normalizeProviderKey(persisted.filter));
      }
      const persistedFilters = resolveAuthFilesFilterState(persisted);
      setHealthFilter(persistedFilters.healthFilter);
      setEnabledFilter(persistedFilters.enabledFilter);
      if (typeof persistedCompactMode !== 'boolean' && typeof persisted.compactMode === 'boolean') {
        compactFallback = persisted.compactMode;
      }
      if (typeof persisted.showQuotaDetails === 'boolean') {
        setShowQuotaDetails(persisted.showQuotaDetails);
      }
      if (isAuthFilesErrorTypeFilter(persisted.errorTypeFilter)) {
        setErrorTypeFilter(persisted.errorTypeFilter);
      }
      if (isAuthFilesSuccessCountFilter(persisted.successCountFilter)) {
        setSuccessCountFilter(persisted.successCountFilter);
      }
      if (isAuthFilesCodexPlanFilter(persisted.codexPlanFilter)) {
        setCodexPlanFilter(persisted.codexPlanFilter);
      }
      if (typeof persisted.search === 'string') {
        setSearch(persisted.search);
      }
      if (typeof persisted.page === 'number' && Number.isFinite(persisted.page)) {
        setPage(Math.max(1, Math.round(persisted.page)));
      }
      const legacyPageSize =
        typeof persisted.pageSize === 'number' && Number.isFinite(persisted.pageSize)
          ? clampCardPageSize(persisted.pageSize)
          : null;
      const regularPageSize =
        typeof persisted.regularPageSize === 'number' && Number.isFinite(persisted.regularPageSize)
          ? clampCardPageSize(persisted.regularPageSize)
          : (legacyPageSize ?? DEFAULT_REGULAR_PAGE_SIZE);
      const compactPageSize =
        typeof persisted.compactPageSize === 'number' && Number.isFinite(persisted.compactPageSize)
          ? clampCardPageSize(persisted.compactPageSize)
          : (legacyPageSize ?? DEFAULT_COMPACT_PAGE_SIZE);
      setPageSizeByMode({
        regular: regularPageSize,
        compact: compactPageSize,
      });
      const persistedSortMode = normalizeAuthFilesSortMode(persisted.sortMode);
      if (persistedSortMode) {
        setSortMode(persistedSortMode);
      }
    }

    // Before card layouts existed, the compact switch was the only choice.
    setLayout(readCardLayout(AUTH_FILES_CARD_LAYOUT_KEY, compactFallback ? 'compact' : 'even'));
    setUiStateHydrated(true);
  }, []);

  useEffect(() => {
    if (!uiStateHydrated) return;

    writeAuthFilesUiState({
      filter,
      healthFilter,
      enabledFilter,
      problemOnly,
      disabledOnly,
      compactMode,
      showQuotaDetails,
      errorTypeFilter,
      successCountFilter,
      codexPlanFilter,
      search,
      page,
      pageSize,
      regularPageSize: pageSizeByMode.regular,
      compactPageSize: pageSizeByMode.compact,
      sortMode,
    });
    writePersistedAuthFilesCompactMode(compactMode);
    writeCardLayout(AUTH_FILES_CARD_LAYOUT_KEY, layout);
  }, [
    compactMode,
    codexPlanFilter,
    layout,
    disabledOnly,
    enabledFilter,
    errorTypeFilter,
    filter,
    healthFilter,
    page,
    pageSize,
    pageSizeByMode,
    problemOnly,
    search,
    showQuotaDetails,
    sortMode,
    successCountFilter,
    uiStateHydrated,
  ]);

  useEffect(() => {
    setPageSizeInput(String(pageSize));
  }, [pageSize]);

  const setCurrentModePageSize = useCallback(
    (next: number) => {
      setPageSizeByMode((current) =>
        compactMode ? { ...current, compact: next } : { ...current, regular: next }
      );
    },
    [compactMode]
  );

  const commitPageSizeInput = useCallback(
    (rawValue: string) => {
      const trimmed = rawValue.trim();
      if (!trimmed) {
        setPageSizeInput(String(pageSize));
        return;
      }

      const value = Number(trimmed);
      if (!Number.isFinite(value)) {
        setPageSizeInput(String(pageSize));
        return;
      }

      const next = clampCardPageSize(value);
      setCurrentModePageSize(next);
      setPageSizeInput(String(next));
      setPage(1);
    },
    [pageSize, setCurrentModePageSize]
  );

  const handlePageSizeChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const rawValue = event.currentTarget.value;
      setPageSizeInput(rawValue);

      const trimmed = rawValue.trim();
      if (!trimmed) return;

      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return;

      const rounded = Math.round(parsed);
      // Reject out-of-range values instead of silently changing the user's input.
      if (clampCardPageSize(rounded) !== rounded) return;

      setCurrentModePageSize(rounded);
      setPage(1);
    },
    [setCurrentModePageSize]
  );

  const handleSortModeChange = useCallback(
    (value: string) => {
      if (!isAuthFilesSortMode(value) || value === sortMode) return;
      setSortMode(value);
      setPage(1);
    },
    [sortMode]
  );

  const handleHealthFilterChange = useCallback((value: AuthFilesHealthFilter) => {
    setHealthFilter(value);
    setPage(1);
  }, []);

  const handleEnabledFilterChange = useCallback((value: AuthFilesEnabledFilter) => {
    setEnabledFilter(value);
    setPage(1);
  }, []);

  /* ---------- Data loading: foreground once, background afterward ---------- */

  const initialLoadDoneRef = useRef(false);

  const handleHeaderRefresh = useCallback(async () => {
    await Promise.all([loadFiles({ background: true }), loadExcluded(), loadModelAlias()]);
  }, [loadFiles, loadExcluded, loadModelAlias]);

  useHeaderRefresh(handleHeaderRefresh);

  useEffect(() => {
    if (!isCurrentLayer) return;
    void loadFiles(initialLoadDoneRef.current ? { background: true } : undefined);
    initialLoadDoneRef.current = true;
    loadExcluded();
    loadModelAlias();
  }, [isCurrentLayer, loadFiles, loadExcluded, loadModelAlias]);

  useInterval(
    () => {
      void loadFiles({ background: true }).catch(() => {});
    },
    isCurrentLayer ? 240_000 : null
  );

  /* ---------- Filtering, sorting, and pagination ---------- */

  const quotaIssueByName = useMemo(() => {
    const result: Record<string, string> = {};
    [antigravityQuota, claudeQuota, codexQuota, kimiQuota, xaiQuota].forEach((quotaMap) => {
      Object.entries(quotaMap).forEach(([name, quota]) => {
        if (quota.status === 'error' && quota.error) result[name] = quota.error;
      });
    });
    return result;
  }, [antigravityQuota, claudeQuota, codexQuota, kimiQuota, xaiQuota]);

  const getProblemMessage = useCallback(
    (file: AuthFileItem) => resolveAuthFileProblemMessage(file, quotaIssueByName[file.name]),
    [quotaIssueByName]
  );

  const existingTypes = useMemo(() => {
    const types = new Set<string>(['all']);
    files.forEach((file) => {
      const type = normalizeProviderKey(String(file.type ?? file.provider ?? ''));
      if (type) types.add(type);
    });
    return Array.from(types);
  }, [files]);

  const filesMatchingStatusFilters = useMemo(() => {
    const statusMatched = filterAuthFilesByHealthAndEnabled(
      files,
      healthFilter,
      enabledFilter,
      getProblemMessage
    );
    return statusMatched.filter((file) => {
      if (
        errorTypeFilter !== 'all' &&
        classifyAuthFileErrorType(getProblemMessage(file)) !== errorTypeFilter
      ) {
        return false;
      }
      if (
        codexPlanFilter !== 'all' &&
        (!isCodexFile(file) ||
          !matchesCodexPlanFilterValue(file, codexPlanFilter, codexQuota[file.name]?.planType))
      ) {
        return false;
      }
      return true;
    });
  }, [
    codexPlanFilter,
    codexQuota,
    enabledFilter,
    errorTypeFilter,
    files,
    getProblemMessage,
    healthFilter,
  ]);

  const healthFilterOptions = useMemo(
    () =>
      [
        { value: 'all', label: t('auth_files.health_filter_all') },
        { value: 'normal', label: t('auth_files.health_filter_normal') },
        { value: 'problem', label: t('auth_files.health_filter_problem') },
      ] satisfies Array<{ value: AuthFilesHealthFilter; label: string }>,
    [t]
  );
  const enabledFilterOptions = useMemo(
    () =>
      [
        { value: 'all', label: t('auth_files.enabled_filter_all') },
        { value: 'enabled', label: t('auth_files.enabled_filter_enabled') },
        { value: 'disabled', label: t('auth_files.enabled_filter_disabled') },
      ] satisfies Array<{ value: AuthFilesEnabledFilter; label: string }>,
    [t]
  );

  const sortOptions = useMemo(
    () => [
      { value: 'default', label: t('auth_files.sort_default') },
      { value: 'az', label: t('auth_files.sort_az') },
      { value: 'import_desc', label: t('auth_files.sort_import_desc') },
      { value: 'import_asc', label: t('auth_files.sort_import_asc') },
      { value: 'priority_desc', label: t('auth_files.sort_priority_desc') },
      { value: 'priority_asc', label: t('auth_files.sort_priority_asc') },
    ],
    [t]
  );

  const errorTypeOptions = useMemo(
    () =>
      ['all', 'usage_limit', 'authentication_error', 'deactivated_workspace', 'other'].map(
        (value) => ({ value, label: t(`auth_files.error_type_filter_${value}`) })
      ),
    [t]
  );
  const successCountOptions = useMemo(
    () =>
      ['all', 'positive', 'zero'].map((value) => ({
        value,
        label: t(`auth_files.success_count_filter_${value}`),
      })),
    [t]
  );
  const codexPlanOptions = useMemo(
    () =>
      [
        'all',
        'plus',
        'pro',
        'pro_lite',
        'team',
        'bug_team',
        'k12_team',
        'regular_team',
        'free',
        'unknown',
      ].map((value) => ({ value, label: t(`auth_files.codex_plan_filter_${value}`) })),
    [t]
  );

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: filesMatchingStatusFilters.length };
    filesMatchingStatusFilters.forEach((file) => {
      const type = normalizeProviderKey(String(file.type ?? file.provider ?? ''));
      if (!type) return;
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  }, [filesMatchingStatusFilters]);

  const normalizedSearch = search.trim();
  const wildcardSearch = useMemo(() => buildWildcardSearch(normalizedSearch), [normalizedSearch]);

  const filtered = useMemo(() => {
    const searchMatched = filesMatchingStatusFilters.filter((item) => {
      const type = normalizeProviderKey(String(item.type ?? item.provider ?? ''));
      const matchType = normalizedFilter === 'all' || type === normalizedFilter;
      return matchType && matchesAuthFileSearch(item, normalizedSearch, wildcardSearch);
    });
    return filterAuthFilesBySuccessCount(searchMatched, successCountFilter);
  }, [
    filesMatchingStatusFilters,
    normalizedFilter,
    normalizedSearch,
    successCountFilter,
    wildcardSearch,
  ]);

  const filteredDeleteTargetNames = useMemo(
    () =>
      resolveAuthFileDeleteTargets(
        filtered,
        filtered.map((file) => file.name)
      ),
    [filtered]
  );
  const filteredEnableTargetNames = useMemo(
    () => resolveAuthFileStatusTargets(filtered, manualRefreshing, true),
    [filtered, manualRefreshing]
  );
  const filteredDisableTargetNames = useMemo(
    () => resolveAuthFileStatusTargets(filtered, manualRefreshing, false),
    [filtered, manualRefreshing]
  );

  const sorted = useMemo(() => sortAuthFiles(filtered, sortMode), [filtered, sortMode]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const pageItems = useMemo(() => sorted.slice(start, start + pageSize), [pageSize, sorted, start]);
  const displayPageItems = useMemo(
    () =>
      pageItems.map((file) => {
        const quotaIssue = quotaIssueByName[file.name];
        return quotaIssue && !resolveAuthFileProblemMessage(file)
          ? { ...file, status_message: quotaIssue }
          : file;
      }),
    [pageItems, quotaIssueByName]
  );
  const selectablePageItems = useMemo(
    () => pageItems.filter((file) => !isRuntimeOnlyAuthFile(file)),
    [pageItems]
  );
  const selectedPageNames = useMemo(
    () =>
      selectablePageItems.filter((file) => selectedFiles.has(file.name)).map((file) => file.name),
    [selectablePageItems, selectedFiles]
  );
  const selectedHasStatusUpdating = useMemo(
    () =>
      selectablePageItems.some(
        (file) =>
          selectedFiles.has(file.name) && statusUpdating[getAuthFileRefreshKey(file)] === true
      ),
    [selectablePageItems, selectedFiles, statusUpdating]
  );
  const filteredHasStatusUpdating = useMemo(
    () =>
      [...filteredEnableTargetNames, ...filteredDisableTargetNames].some(
        (key) => statusUpdating[key] === true
      ),
    [filteredDisableTargetNames, filteredEnableTargetNames, statusUpdating]
  );
  const batchStatusButtonsDisabled =
    disableControls ||
    selectedPageNames.length === 0 ||
    batchStatusUpdating ||
    selectedHasStatusUpdating;
  const filteredStatusButtonsDisabled =
    disableControls || batchStatusUpdating || filteredHasStatusUpdating;

  const confirmBatchStatus = useCallback(
    (targetNames: string[], enabled: boolean, scope: string) => {
      if (targetNames.length === 0) return;
      showConfirmation({
        title: t(
          enabled
            ? 'auth_files.batch_enable_confirm_title'
            : 'auth_files.batch_disable_confirm_title'
        ),
        message: t(
          enabled
            ? 'auth_files.batch_enable_confirm_message'
            : 'auth_files.batch_disable_confirm_message',
          { count: targetNames.length, scope }
        ),
        confirmText: t(
          enabled
            ? 'auth_files.batch_enable_confirm_button'
            : 'auth_files.batch_disable_confirm_button'
        ),
        variant: enabled ? 'primary' : 'danger',
        onConfirm: () => batchSetStatus(targetNames, enabled),
      });
    },
    [batchSetStatus, showConfirmation, t]
  );

  /* ---------- Header telemetry ---------- */

  const activeCount = useMemo(() => files.filter((file) => file.disabled !== true).length, [files]);
  const problemCount = useMemo(
    () => files.filter((file) => file.disabled !== true && Boolean(getProblemMessage(file))).length,
    [files, getProblemMessage]
  );

  /* ---------- One-time first-paint card entrance ---------- */

  const [cardsAnimated, setCardsAnimated] = useState(false);
  const enableCardEntrance = !cardsAnimated && isCurrentLayer && !loading && pageItems.length > 0;
  useEffect(() => {
    if (enableCardEntrance) {
      setCardsAnimated(true);
    }
  }, [enableCardEntrance]);
  const cardEntranceDelay = (index: number): number | null => {
    if (!enableCardEntrance) return null;
    if (pageItems.length <= 1) return 0;
    return Math.round((index / (pageItems.length - 1)) * CARD_ENTRANCE_BUDGET_MS);
  };

  /* ---------- Miscellaneous ---------- */

  const copyTextWithNotification = useCallback(
    async (text: string) => {
      const copied = await copyToClipboard(text);
      showNotification(
        copied
          ? t('notification.link_copied', { defaultValue: 'Copied to clipboard' })
          : t('notification.copy_failed', { defaultValue: 'Copy failed' }),
        copied ? 'success' : 'error'
      );
    },
    [showNotification, t]
  );

  const openModelRules = useCallback(
    (kind: ModelRulesKind, provider?: string) => {
      navigate(buildModelRulesPath(kind, provider), { state: { fromAuthFiles: true } });
    },
    [navigate]
  );

  const clearFilters = useCallback(() => {
    setFilter('all');
    setHealthFilter('all');
    setEnabledFilter('all');
    setErrorTypeFilter('all');
    setSuccessCountFilter('all');
    setCodexPlanFilter('all');
    setSearch('');
    setPage(1);
  }, []);

  const deleteAllButtonLabel = (() => {
    if (
      normalizedSearch.length > 0 ||
      errorTypeFilter !== 'all' ||
      successCountFilter !== 'all' ||
      codexPlanFilter !== 'all' ||
      healthFilter === 'normal'
    ) {
      return t('auth_files.delete_filtered_result_button', {
        count: filteredDeleteTargetNames.length,
      });
    }
    if (enabledOnly || disabledOnly) {
      return t('auth_files.delete_filtered_result_button', {
        count: filteredDeleteTargetNames.length,
      });
    }
    if (problemOnly) {
      return normalizedFilter === 'all'
        ? t('auth_files.delete_problem_button')
        : t('auth_files.delete_problem_button_with_type', {
            type: getTypeLabel(t, normalizedFilter),
          });
    }
    return normalizedFilter === 'all'
      ? t('auth_files.delete_all_button')
      : `${t('common.delete')} ${getTypeLabel(t, normalizedFilter)}`;
  })();

  const oauthSectionRef = useRevealOnScroll<HTMLDivElement>();

  const isFirstRunEmpty = !loading && files.length === 0 && !error;
  const isNoResults = !loading && files.length > 0 && pageItems.length === 0;

  const gridClasses = [
    styles.grid,
    compactMode ? styles.gridCompact : '',
    showQuotaDetails && activeQuotaFilter ? styles.gridQuota : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Credentials whose quota is loading, joined into one string so the selector result compares
  // by value. Stacked prevents loading cards from shrinking, but allows growth to avoid overlap.
  const loadingQuotaKeys = useQuotaStore((state) =>
    Object.values(QUOTA_ADAPTERS)
      .flatMap((adapter) =>
        Object.entries(adapter.storeSelector(state as unknown as QuotaStore))
          .filter(([, quota]) => quota?.status === 'loading')
          .map(([key]) => key)
      )
      .join('\n')
  );
  const loadingQuotaSet = useMemo(() => new Set(loadingQuotaKeys.split('\n')), [loadingQuotaKeys]);

  const renderCard = (file: (typeof pageItems)[number], index: number) => (
    <AuthFileCard
      key={getQuotaCacheKey(file)}
      file={file}
      compact={compactMode}
      selected={selectedFiles.has(file.name)}
      resolvedTheme={resolvedTheme}
      disableControls={disableControls}
      deleting={deleting}
      statusUpdating={statusUpdating}
      manualRefreshing={manualRefreshing}
      showQuotaDetails={showQuotaDetails}
      cooldownResetting={cooldownResetting}
      quotaFilterType={activeQuotaFilter}
      statusBarCache={statusBarCache}
      entranceDelayMs={cardEntranceDelay(index)}
      onRecovery={
        filesRevision !== apiClient.getConnectionRevision()
          ? undefined
          : (file) => {
              if (filesRevision === apiClient.getConnectionRevision())
                setRecoveryTarget({ key: getAuthFileRefreshKey(file), revision: filesRevision });
            }
      }
      onShowModels={showModels}
      onDownload={handleDownload}
      onManualRefresh={handleManualRefresh}
      onCooldownReset={handleCooldownReset}
      onOpenPrefixProxyEditor={openPrefixProxyEditor}
      onDelete={handleDelete}
      onToggleStatus={handleStatusToggle}
      onToggleSelect={toggleSelect}
    />
  );

  return (
    <div className={styles.page}>
      <VaultHeader
        syncingModelCatalog={syncingModelCatalog}
        onSyncModelCatalog={() => void syncModelCatalog()}
        modelCatalogSyncDisabled={connectionStatus !== 'connected'}
        totalCount={files.length}
        activeCount={activeCount}
        problemCount={problemCount}
        loading={loading}
        refreshing={refreshing}
        uploading={uploading}
        disableControls={disableControls}
        onUpload={handleUploadClick}
        onRefresh={() => void handleHeaderRefresh()}
        refreshingCredentials={refreshingAllCredentials}
        credentialRefreshDisabled={Object.keys(manualRefreshing).length > 0}
        onRefreshCredentials={handleRefreshAllCredentials}
      />
      <AuthFileRefreshResults results={refreshResults} onClose={closeRefreshResults} />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <VaultPulse files={files} statusBarCache={statusBarCache} />

      <section className={styles.workbench} aria-label={t('auth_files.title_section')}>
        <ProviderTabs
          types={existingTypes}
          counts={typeCounts}
          active={normalizedFilter}
          resolvedTheme={resolvedTheme}
          onChange={(type) => {
            setFilter(type);
            setPage(1);
          }}
        />

        <AuthFilesToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          healthFilter={healthFilter}
          healthFilterOptions={healthFilterOptions}
          onHealthFilterChange={handleHealthFilterChange}
          enabledFilter={enabledFilter}
          enabledFilterOptions={enabledFilterOptions}
          onEnabledFilterChange={handleEnabledFilterChange}
          sortMode={sortMode}
          sortOptions={sortOptions}
          onSortModeChange={handleSortModeChange}
          pageSizeInput={pageSizeInput}
          onPageSizeInputChange={handlePageSizeChange}
          onPageSizeCommit={commitPageSizeInput}
          showQuotaDetails={showQuotaDetails}
          onShowQuotaDetailsChange={setShowQuotaDetails}
          layout={layout}
          onLayoutChange={setLayout}
          deleteLabel={deleteAllButtonLabel}
          deleteDisabled={disableControls || loading || deletingAll || filteredDeleteTargetNames.length === 0}
          deleteLoading={deletingAll}
          onDelete={() => batchDelete(filteredDeleteTargetNames)}
        />

        <div className={styles.advancedFilters}>
          <Select
            value={errorTypeFilter}
            options={errorTypeOptions}
            onChange={(value) => {
              if (isAuthFilesErrorTypeFilter(value)) setErrorTypeFilter(value);
              setPage(1);
            }}
            ariaLabel={t('auth_files.error_type_filter_label')}
            size="sm"
          />
          <Select
            value={successCountFilter}
            options={successCountOptions}
            onChange={(value) => {
              if (isAuthFilesSuccessCountFilter(value)) setSuccessCountFilter(value);
              setPage(1);
            }}
            ariaLabel={t('auth_files.success_count_filter_label')}
            size="sm"
          />
          <Select
            value={codexPlanFilter}
            options={codexPlanOptions}
            onChange={(value) => {
              if (isAuthFilesCodexPlanFilter(value)) setCodexPlanFilter(value);
              setPage(1);
            }}
            ariaLabel={t('auth_files.codex_plan_filter_label')}
            size="sm"
          />
        </div>

        <div className={styles.filteredStatusActions}>
          <span>
            {t('auth_files.bulk_filtered_desc', { count: filteredDeleteTargetNames.length })}
          </span>
          <div className={styles.filteredStatusButtons}>
            <Button
              size="sm"
              onClick={() =>
                confirmBatchStatus(
                  filteredEnableTargetNames,
                  true,
                  t('auth_files.scope_filtered_result')
                )
              }
              disabled={filteredStatusButtonsDisabled || filteredEnableTargetNames.length === 0}
              loading={batchStatusUpdating && filteredEnableTargetNames.length > 0}
            >
              {t('auth_files.batch_enable_filtered_button', {
                count: filteredEnableTargetNames.length,
              })}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                confirmBatchStatus(
                  filteredDisableTargetNames,
                  false,
                  t('auth_files.scope_filtered_result')
                )
              }
              disabled={filteredStatusButtonsDisabled || filteredDisableTargetNames.length === 0}
              loading={batchStatusUpdating && filteredDisableTargetNames.length > 0}
            >
              {t('auth_files.batch_disable_filtered_button', {
                count: filteredDisableTargetNames.length,
              })}
            </Button>
          </div>
        </div>

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className={gridClasses} aria-hidden="true">
            {Array.from({ length: SKELETON_CARD_COUNT }, (_, index) => (
              <Skeleton key={index} height={206} rounded={14} />
            ))}
          </div>
        ) : isFirstRunEmpty ? (
          <EmptyState
            title={t('auth_files.empty_title')}
            description={t('auth_files.empty_desc')}
            action={
              <div className={styles.emptyActions}>
                <Button
                  size="sm"
                  onClick={handleUploadClick}
                  disabled={disableControls || uploading}
                >
                  {t('auth_files.upload_button')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => navigate('/oauth')}>
                  {t('auth_files.empty_oauth_link')}
                </Button>
              </div>
            }
          />
        ) : isNoResults ? (
          <EmptyState
            title={t('auth_files.search_empty_title')}
            description={t('auth_files.search_empty_desc')}
            action={
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                {t('auth_files.no_results_clear')}
              </Button>
            }
          />
        ) : (
          // One container for every layout, so switching layouts never remounts the cards.
          <StackedColumns
            stacked={layout !== 'even'}
            className={layout === 'even' ? gridClasses : undefined}
            minColumnWidth={compactMode && !activeQuotaFilter ? 260 : 340}
            gap={16}
            items={displayPageItems.map((file, index) => ({
              key: getQuotaCacheKey(file),
              node: renderCard(file, index),
              settled: !loadingQuotaSet.has(getQuotaCacheKey(file)),
            }))}
          />
        )}

        {!loading && sorted.length > pageSize && (
          <div className={styles.pagination}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
            >
              {t('auth_files.pagination_prev')}
            </Button>
            <div className={styles.pageInfo}>
              {t('auth_files.pagination_info', {
                current: currentPage,
                total: totalPages,
                count: sorted.length,
              })}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
            >
              {t('auth_files.pagination_next')}
            </Button>
          </div>
        )}
      </section>

      <AuthFilesImportOptionsModal
        open={importOptionsOpen}
        uploading={uploading}
        disableControls={disableControls}
        onClose={handleImportOptionsClose}
        onSelectFiles={handleImportFileSelect}
      />

      <div ref={oauthSectionRef}>
        <ModelRulesEntry
          excluded={excluded}
          excludedError={excludedError}
          modelAlias={modelAlias}
          modelAliasError={modelAliasError}
          scope={normalizedFilter}
          resolvedTheme={resolvedTheme}
          onOpenExcluded={(provider) => openModelRules('excluded', provider)}
          onOpenAlias={(provider) => openModelRules('alias', provider)}
          onRetryExcluded={loadExcluded}
          onRetryAlias={loadModelAlias}
        />
      </div>

      <AuthFileModelsModal
        open={modelsModalOpen}
        fileName={modelsFileName}
        fileType={modelsFileType}
        loading={modelsLoading}
        error={modelsError}
        models={modelsList}
        excluded={excluded}
        onClose={closeModelsModal}
        onCopyText={copyTextWithNotification}
      />

      {isCurrentLayer && recoveryFile && recoveryTarget && !disableControls && (
        <CredentialRecoveryDialog
          file={recoveryFile}
          revision={recoveryTarget.revision}
          key={recoveryTarget.key}
          onClose={closeRecovery}
          onRefresh={() => {
            invalidateDerivedCaches([recoveryFile.name]);
            void loadFiles({ background: true });
          }}
        />
      )}
      <AuthFileDetailsSheet
        disableControls={disableControls}
        editor={prefixProxyEditor}
        updatedText={prefixProxyUpdatedText}
        dirty={prefixProxyDirty}
        onClose={closePrefixProxyEditor}
        onCopyText={copyTextWithNotification}
        onSave={handlePrefixProxySave}
        onChange={handlePrefixProxyChange}
      />

      <BatchActionBar
        selectionCount={selectedPageNames.length}
        selectablePageCount={selectablePageItems.length}
        disableControls={disableControls || deletingAll}
        batchStatusDisabled={batchStatusButtonsDisabled}
        onSelectPage={() => selectAllVisible(pageItems)}
        onInvertPage={() => invertVisibleSelection(pageItems)}
        onDeselectAll={deselectAll}
        onDownload={() => void batchDownload(selectedPageNames)}
        onEnable={() =>
          confirmBatchStatus(
            resolveAuthFileStatusTargets(
              pageItems.filter((file) => selectedFiles.has(file.name)),
              manualRefreshing,
              true
            ),
            true,
            t('auth_files.scope_selected_page_items')
          )
        }
        onDisable={() =>
          confirmBatchStatus(
            resolveAuthFileStatusTargets(
              pageItems.filter((file) => selectedFiles.has(file.name)),
              manualRefreshing,
              false
            ),
            false,
            t('auth_files.scope_selected_page_items')
          )
        }
        onDelete={() =>
          batchDelete(selectedPageNames, {
            title: t('auth_files.batch_delete_filtered_title'),
            message: t('auth_files.batch_delete_scope_confirm_message', {
              count: selectedPageNames.length,
              scope: t('auth_files.scope_selected_page_items'),
            }),
            confirmText: t('auth_files.batch_delete_confirm_button'),
          })
        }
      />
    </div>
  );
}
