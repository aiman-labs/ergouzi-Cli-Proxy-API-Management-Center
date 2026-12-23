import type { ComponentType } from 'react';
import {
  IconCode,
  IconKey,
  IconNetwork,
  IconSatellite,
  IconScrollText,
  IconShield,
  IconSlidersHorizontal,
  IconTimer,
  type IconProps,
} from '@/components/ui/icons';
import type { VisualConfigFieldPath } from '@/types/visualConfig';
import type { VisualSectionId } from './searchIndex';

/** Editing mode: visual form or YAML source. */
export type ConfigEditorMode = 'visual' | 'source';

/** Top tabs: `common`, the successor to simple mode, plus seven canonical sections. */
export type ConfigTabId = 'common' | VisualSectionId;

export const CONFIG_SECTION_IDS = [
  'connectivity',
  'network',
  'logging',
  'quota',
  'streaming',
  'advanced',
  'payload',
] as const satisfies readonly VisualSectionId[];

export const CONFIG_TAB_IDS: readonly ConfigTabId[] = ['common', ...CONFIG_SECTION_IDS];

/** Section numbers 01-07; the common alias view has no number. */
export const SECTION_INDEX_LABELS: Record<VisualSectionId, string> = {
  connectivity: '01',
  network: '02',
  logging: '03',
  quota: '04',
  streaming: '05',
  advanced: '06',
  payload: '07',
};

export const CONFIG_TAB_ICONS: Record<ConfigTabId, ComponentType<IconProps>> = {
  common: IconSlidersHorizontal,
  connectivity: IconKey,
  network: IconNetwork,
  logging: IconScrollText,
  quota: IconTimer,
  streaming: IconSatellite,
  advanced: IconShield,
  payload: IconCode,
};

/** Six common fields shared with canonical sections through fields/sharedFields.tsx. */
export const COMMON_FIELD_IDS = [
  'host',
  'port',
  'apiKeys',
  'proxyUrl',
  'debug',
  'loggingToFile',
] as const;

/**
 * Validation field paths owned by each section, used to bucket tab error badges.
 * Payload validation uses the separate hasPayloadValidationErrors flag.
 */
export const SECTION_VALIDATION_FIELDS: Record<VisualSectionId, readonly VisualConfigFieldPath[]> =
  {
    connectivity: [
      'port',
      'serverId',
      'trustedProxies',
      'discoveryServiceType',
      'maxRequestBodyBytes',
    ],
    network: [
      'tlsHandshakeTimeoutSeconds',
      'requestRetry',
      'maxRetryCredentials',
      'maxRetryInterval',
      'authAutoRefreshWorkers',
      'routingCodexProPlanPriority',
      'routingCodexPlusPlanPriority',
      'routingCodexTeamPlanPriority',
      'transientErrorCooldownSeconds',
      'videoResultAuthCacheTTL',
    ],
    logging: ['errorLogsMaxFiles', 'logsMaxTotalSizeMb', 'redisUsageQueueRetentionSeconds'],
    quota: [
      'quotaAutoDisableScanIntervalSeconds',
      'quotaAutoDisableScanConcurrency',
      'quotaAutoDisableScanRateLimitPerSecond',
      'quotaAutoDisableProbeTimeoutSeconds',
      'quotaAutoDisableMinCapacityCoveragePercent',
      'quotaAutoDisableProPlanThresholdPercent',
      'quotaAutoDisableProPlanResumeThresholdPercent',
      'quotaAutoDisablePlusPlanThresholdPercent',
      'quotaAutoDisablePlusPlanResumeThresholdPercent',
      'quotaAutoDisableTeamPlanThresholdPercent',
      'quotaAutoDisableTeamPlanResumeThresholdPercent',
      'quotaCapacityProFiveHourThreshold',
      'quotaCapacityProWeeklyThreshold',
      'quotaCapacityPlusFiveHourThreshold',
      'quotaCapacityPlusWeeklyThreshold',
      'quotaCapacityTeamFiveHourThreshold',
      'quotaCapacityTeamWeeklyThreshold',
    ],
    streaming: [
      'streaming.keepaliveSeconds',
      'streaming.bootstrapRetries',
      'streaming.nonstreamKeepaliveInterval',
    ],
    advanced: [
      'modelCatalog',
      'codexModelCatalog',
      'devinModelCatalog',
      'claudeHeaderTimezone',
      'codexStreamBootstrapTimeout',
      'antigravityConnectionPoolIdleTimeout',
      'antigravityConnectionPoolMaxIdleConnsPerHost',
      'codexLiveMediaRelayMaxSessions',
      'codexLiveMediaRelayPublicIP',
      'codexLiveMediaRelayUDPPortMin',
      'codexLiveMediaRelayUDPPortMax',
      'oauthErrorRules',
      'codexLiveMediaRelayICEServers',
    ],
    payload: [],
  };

/**
 * Maps searchable field IDs to visual dirty-field keys.
 * The configFieldParity regression enforces parity with the sections and search index.
 */
export const FIELD_VALUE_KEYS: Record<string, readonly string[]> = {
  routingSessionAffinityRebindOn: ['routingSessionAffinityRebindOn'],
  routingSessionAffinityRebindOnModels: ['routingSessionAffinityRebindOnModels'],
  maxRequestBodyBytes: ['maxRequestBodyBytes'],
  tlsHandshakeTimeoutSeconds: ['tlsHandshakeTimeoutSeconds'],
  sendKeepaliveBeforeFt: ['sendKeepaliveBeforeFt'],
  modelCatalog: ['modelCatalog'],
  codexModelCatalog: ['codexModelCatalog'],
  googleUltraClientId: ['googleUltraClientId'],
  googleUltraClientSecret: ['googleUltraClientSecret'],
  googleUltraClientVersion: ['googleUltraClientVersion'],
  devinModelCatalog: ['devinModelCatalog'],
  routingSessionAffinitySubagents: ['routingSessionAffinitySubagents'],
  saveCooldownStatus: ['saveCooldownStatus'],
  transientErrorCooldownSeconds: ['transientErrorCooldownSeconds'],
  videoResultAuthCacheTTL: ['videoResultAuthCacheTTL'],
  claudeHeaderTimezone: ['claudeHeaderTimezone'],
  claudeModelLevelCooling: ['claudeModelLevelCooling'],
  claudeDisableCloakMode: ['claudeDisableCloakMode'],
  claudeCodeDisableCloakingModelList: ['claudeCodeDisableCloakingModelList'],
  codexDisableCloaking: ['codexDisableCloaking'],
  codexModelLevelCooling: ['codexModelLevelCooling'],
  codexStreamBootstrapBuffering: ['codexStreamBootstrapBuffering'],
  codexStreamBootstrapTimeout: ['codexStreamBootstrapTimeout'],
  codexOptimizeMultiAgentV2: ['codexOptimizeMultiAgentV2'],
  codexOrphanDelegationCompatibility: ['codexOrphanDelegationCompatibility'],
  codexResponseSteering: ['codexResponseSteering'],
  antigravityConnectionPoolEnabled: ['antigravityConnectionPoolEnabled'],
  antigravityConnectionPoolIdleTimeout: ['antigravityConnectionPoolIdleTimeout'],
  antigravityConnectionPoolMaxIdleConnsPerHost: ['antigravityConnectionPoolMaxIdleConnsPerHost'],
  xaiInjectXSearch: ['xaiInjectXSearch'],
  codexLiveMediaRelayEnabled: ['codexLiveMediaRelayEnabled'],
  codexLiveMediaRelayMaxSessions: ['codexLiveMediaRelayMaxSessions'],
  codexLiveMediaRelayDisablePrivateRemoteIPs: ['codexLiveMediaRelayDisablePrivateRemoteIPs'],
  codexLiveMediaRelayPublicIP: ['codexLiveMediaRelayPublicIP'],
  codexLiveMediaRelayUDPPortMin: ['codexLiveMediaRelayUDPPortMin'],
  codexLiveMediaRelayUDPPortMax: ['codexLiveMediaRelayUDPPortMax'],
  codexLiveMediaRelayICEServers: ['codexLiveMediaRelayICEServers'],

  // ── connectivity ──────────────────────────────────────────────────────────
  githubToken: ['githubToken'],
  serverId: ['serverId'],
  oauthErrorRules: ['oauthErrorRules'],
  trustedProxies: ['trustedProxies'],
  discoveryEnabled: ['discoveryEnabled'],
  discoveryServiceName: ['discoveryServiceName'],
  discoveryServiceType: ['discoveryServiceType'],
  discoverySubtypes: ['discoverySubtypes'],
  discoveryInterfacesInclude: ['discoveryInterfacesInclude'],
  discoveryInterfacesExclude: ['discoveryInterfacesExclude'],
  discoveryAuthRequired: ['discoveryAuthRequired'],
  host: ['host'],
  port: ['port'],
  authDir: ['authDir'],
  apiKeys: ['apiKeysText'],
  tlsEnable: ['tlsEnable'],
  tlsCert: ['tlsCert'],
  tlsKey: ['tlsKey'],
  rmAllowRemote: ['rmAllowRemote'],
  rmDisableControlPanel: ['rmDisableControlPanel'],
  rmDisableAutoUpdatePanel: ['rmDisableAutoUpdatePanel'],
  rmSecretKey: ['rmSecretKey'],
  rmPanelRepo: ['rmPanelRepo'],
  // ── network ───────────────────────────────────────────────────────────────
  proxyUrl: ['proxyUrl'],
  requestRetry: ['requestRetry'],
  maxRetryCredentials: ['maxRetryCredentials'],
  maxRetryInterval: ['maxRetryInterval'],
  authAutoRefreshWorkers: ['authAutoRefreshWorkers'],
  routingStrategy: ['routingStrategy'],
  routingCodexProPlanPriority: ['routingCodexProPlanPriority'],
  routingCodexPlusPlanPriority: ['routingCodexPlusPlanPriority'],
  routingCodexTeamPlanPriority: ['routingCodexTeamPlanPriority'],
  disableImageGeneration: ['disableImageGeneration'],
  gptImage2BaseModel: ['gptImage2BaseModel'],
  routingSessionAffinityTTL: ['routingSessionAffinityTTL'],
  forceModelPrefix: ['forceModelPrefix'],
  passthroughHeaders: ['passthroughHeaders'],
  disableCooling: ['disableCooling'],
  routingSessionAffinity: ['routingSessionAffinity'],
  wsAuth: ['wsAuth'],
  // ── logging ───────────────────────────────────────────────────────────────
  debug: ['debug'],
  commercialMode: ['commercialMode'],
  loggingToFile: ['loggingToFile'],
  logsMaxTotalSizeMb: ['logsMaxTotalSizeMb'],
  errorLogsMaxFiles: ['errorLogsMaxFiles'],
  redisUsageQueueRetentionSeconds: ['redisUsageQueueRetentionSeconds'],
  usageStatisticsEnabled: ['usageStatisticsEnabled'],
  // ── quota ─────────────────────────────────────────────────────────────────
  quotaAutoDisableEnabled: ['quotaAutoDisableEnabled'],
  quotaAutoDisableAutoEnable: ['quotaAutoDisableAutoEnable'],
  quotaAutoDisableScanIntervalSeconds: ['quotaAutoDisableScanIntervalSeconds'],
  quotaAutoDisableScanConcurrency: ['quotaAutoDisableScanConcurrency'],
  quotaAutoDisableScanRateLimitPerSecond: ['quotaAutoDisableScanRateLimitPerSecond'],
  quotaAutoDisableProbeTimeoutSeconds: ['quotaAutoDisableProbeTimeoutSeconds'],
  quotaAutoDisableMinCapacityCoveragePercent: ['quotaAutoDisableMinCapacityCoveragePercent'],
  quotaAutoDisableProPlanEnabled: ['quotaAutoDisableProPlanEnabled'],
  quotaAutoDisableProPlanThresholdPercent: ['quotaAutoDisableProPlanThresholdPercent'],
  quotaAutoDisableProPlanResumeThresholdPercent: ['quotaAutoDisableProPlanResumeThresholdPercent'],
  quotaAutoDisablePlusPlanEnabled: ['quotaAutoDisablePlusPlanEnabled'],
  quotaAutoDisablePlusPlanThresholdPercent: ['quotaAutoDisablePlusPlanThresholdPercent'],
  quotaAutoDisablePlusPlanResumeThresholdPercent: [
    'quotaAutoDisablePlusPlanResumeThresholdPercent',
  ],
  quotaAutoDisableTeamPlanEnabled: ['quotaAutoDisableTeamPlanEnabled'],
  quotaAutoDisableTeamPlanThresholdPercent: ['quotaAutoDisableTeamPlanThresholdPercent'],
  quotaAutoDisableTeamPlanResumeThresholdPercent: [
    'quotaAutoDisableTeamPlanResumeThresholdPercent',
  ],
  quotaAutoDisableProFiveHourCapacityAlertThreshold: [
    'quotaAutoDisableProFiveHourCapacityAlertThreshold',
  ],
  quotaCapacityAlertsEnabled: ['quotaCapacityAlertsEnabled'],
  quotaCapacitySnapshotsIncluded: ['quotaCapacitySnapshotsIncluded'],
  quotaCapacityProFiveHourThreshold: ['quotaCapacityProFiveHourThreshold'],
  quotaCapacityProWeeklyThreshold: ['quotaCapacityProWeeklyThreshold'],
  quotaCapacityPlusFiveHourThreshold: ['quotaCapacityPlusFiveHourThreshold'],
  quotaCapacityPlusWeeklyThreshold: ['quotaCapacityPlusWeeklyThreshold'],
  quotaCapacityTeamFiveHourThreshold: ['quotaCapacityTeamFiveHourThreshold'],
  quotaCapacityTeamWeeklyThreshold: ['quotaCapacityTeamWeeklyThreshold'],
  // ── streaming ─────────────────────────────────────────────────────────────
  streamingKeepaliveSeconds: ['streaming.keepaliveSeconds'],
  streamingBootstrapRetries: ['streaming.bootstrapRetries'],
  streamingNonstreamKeepalive: ['streaming.nonstreamKeepaliveInterval'],
  // ── advanced ──────────────────────────────────────────────────────────────
  quotaAntigravityCredits: ['quotaAntigravityCredits'],
  pluginsEnabled: ['pluginsEnabled'],
  pluginStoreSources: ['pluginStoreSources'],
  pluginStoreAuth: ['pluginStoreAuth'],
  antigravitySensitiveWordsReplace: ['antigravitySensitiveWordsReplace'],
  antigravitySensitivePatternsReplace: ['antigravitySensitivePatternsReplace'],
  devinSensitiveWordsReplace: ['devinSensitiveWordsReplace'],
  devinSensitivePatternsReplace: ['devinSensitivePatternsReplace'],
  antigravitySensitiveWords: ['antigravitySensitiveWords'],
  devinSensitiveWords: ['devinSensitiveWords'],
  antigravitySignatureCacheEnabled: ['antigravitySignatureCacheEnabled'],
  antigravitySignatureBypassStrict: ['antigravitySignatureBypassStrict'],
  claudeHeaderUserAgent: ['claudeHeaderUserAgent'],
  claudeHeaderPackageVersion: ['claudeHeaderPackageVersion'],
  claudeHeaderRuntimeVersion: ['claudeHeaderRuntimeVersion'],
  claudeHeaderOs: ['claudeHeaderOs'],
  claudeHeaderArch: ['claudeHeaderArch'],
  claudeHeaderTimeout: ['claudeHeaderTimeout'],
  claudeHeaderStabilizeDeviceProfile: ['claudeHeaderStabilizeDeviceProfile'],
  codexHeaderUserAgent: ['codexHeaderUserAgent'],
  codexHeaderBetaFeatures: ['codexHeaderBetaFeatures'],
  // ── payload ───────────────────────────────────────────────────────────────
  payloadDefaultRules: ['payloadDefaultRules'],
  payloadDefaultRawRules: ['payloadDefaultRawRules'],
  payloadOverrideRules: ['payloadOverrideRules'],
  payloadOverrideRawRules: ['payloadOverrideRawRules'],
  payloadFilterRules: ['payloadFilterRules'],
  payloadReplaceRules: ['payloadReplaceRules'],
};

/** Shared tab and tabpanel DOM ID generator for consistent ARIA relationships. */
export const configTabDomId = (id: ConfigTabId) => `config-tab-${id}`;
export const configPanelDomId = (id: ConfigTabId) => `config-panel-${id}`;

/** localStorage keys: mode retains the old visual/source key while section is new. */
export const CONFIG_MODE_STORAGE_KEY = 'config-management:tab';
export const CONFIG_SECTION_STORAGE_KEY = 'config-management:section';
/** Persisted key from the removed simple/full mode axis, cleared on mount. */
export const LEGACY_EDITOR_MODE_STORAGE_KEY = 'config-management:editor-mode';
