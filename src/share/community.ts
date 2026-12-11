export const COMMUNITY_EDITION = true
export const COMMUNITY_APP_ID = 'com.yanknote.ce'
export const COMMUNITY_APP_NAME = 'yank-note-ce'
export const COMMUNITY_DISPLAY_NAME = 'Yank Note Community Edition'
export const COMMUNITY_UPSTREAM_AUTHOR = 'purocean'
export const COMMUNITY_UPSTREAM_REPO = 'https://github.com/purocean/yn'
export const COMMUNITY_LICENSE = 'AGPL-3.0'
export const COMMUNITY_CONFIG_SCHEMA_VERSION = 2

export type CommunityCapability =
  | 'themes'
  | 'previewThemes'
  | 'docHistoryEnhanced'
  | 'localMacro'
  | 'communityAI'
  | 'agentTerminal'
  | 'multiWindow'
  | 'configMigration'
  | 'graphvizRenderer'
  | 'localExtensions'

export interface CommunityCapabilityInfo {
  id: CommunityCapability
  enabled: boolean
  offline: boolean
  description: string
}

export const COMMUNITY_CAPABILITIES: Record<CommunityCapability, CommunityCapabilityInfo> = {
  themes: {
    id: 'themes',
    enabled: true,
    offline: true,
    description: 'Built-in offline application and Monaco editor themes (including VSCode Dark+)',
  },
  previewThemes: {
    id: 'previewThemes',
    enabled: true,
    offline: true,
    description: 'Independent Markdown preview theme and CSS isolation system',
  },
  docHistoryEnhanced: {
    id: 'docHistoryEnhanced',
    enabled: true,
    offline: true,
    description: 'Local document snapshots, version pinning, keyword search, retention policies, and export',
  },
  localMacro: {
    id: 'localMacro',
    enabled: true,
    offline: true,
    description: 'Local Markdown inline macro evaluation with safe-mode protections',
  },
  communityAI: {
    id: 'communityAI',
    enabled: true,
    offline: false,
    description: 'Independent multi-provider AI assistant supporting OpenAI-compatible, Gemini, DeepSeek, Ollama, and LM Studio',
  },
  agentTerminal: {
    id: 'agentTerminal',
    enabled: true,
    offline: true,
    description: 'Multi-session PTY terminal with configurable AI CLI agent profiles and document integration',
  },
  multiWindow: {
    id: 'multiWindow',
    enabled: true,
    offline: true,
    description: 'Multi-window workspace support and conflict-safe external file sync',
  },
  configMigration: {
    id: 'configMigration',
    enabled: true,
    offline: true,
    description: 'Automatic config backups and non-destructive migration from legacy ~/yank-note directory',
  },
  graphvizRenderer: {
    id: 'graphvizRenderer',
    enabled: true,
    offline: true,
    description: 'Offline Graphviz DOT diagram rendering via local dot binary',
  },
  localExtensions: {
    id: 'localExtensions',
    enabled: true,
    offline: true,
    description: 'Install extensions offline from local folders, .tgz, or .zip packages',
  },
}

/**
 * Check whether a Community Edition capability is enabled.
 * This registry is strictly independent from official commercial LicenseToken checks (`getPurchased()`).
 */
export function hasCommunityCapability (capability: CommunityCapability): boolean {
  return Boolean(COMMUNITY_EDITION && COMMUNITY_CAPABILITIES[capability]?.enabled)
}

export function listCommunityCapabilities (): CommunityCapabilityInfo[] {
  return Object.values(COMMUNITY_CAPABILITIES)
}
