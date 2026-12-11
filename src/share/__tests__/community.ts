import { describe, expect, test } from 'vitest'
import {
  COMMUNITY_APP_NAME,
  COMMUNITY_CAPABILITIES,
  COMMUNITY_DISPLAY_NAME,
  hasCommunityCapability,
} from '../community'
import { getTerminalProfiles, parseCustomTerminalProfiles } from '../terminal-profiles'

describe('community capabilities and terminal profiles', () => {
  test('exposes isolated community edition identifiers and local capabilities', () => {
    expect(COMMUNITY_APP_NAME).toBe('yank-note-ce')
    expect(COMMUNITY_DISPLAY_NAME).toBe('Yank Note Community Edition')
    expect(hasCommunityCapability('themes')).toBe(true)
    expect(hasCommunityCapability('previewThemes')).toBe(true)
    expect(hasCommunityCapability('localMacro')).toBe(true)
    expect(hasCommunityCapability('docHistoryEnhanced')).toBe(true)
    expect(hasCommunityCapability('communityAI')).toBe(true)
    expect(hasCommunityCapability('agentTerminal')).toBe(true)
    expect(hasCommunityCapability('localExtensions')).toBe(true)
    expect(Object.values(COMMUNITY_CAPABILITIES).every(item => item.enabled)).toBe(true)
  })

  test('provides platform-appropriate shells and built-in AI Agent CLI profiles', () => {
    const winProfiles = getTerminalProfiles('win32')
    const winIds = winProfiles.map(p => p.id)
    expect(winIds).toEqual(expect.arrayContaining([
      'default-shell',
      'codex',
      'claude-code',
      'gemini-cli',
      'opencode',
      'agy',
      'powershell',
      'cmd',
      'git-bash',
      'wsl',
    ]))
    expect(winIds).not.toContain('zsh')

    const linuxProfiles = getTerminalProfiles('linux')
    const linuxIds = linuxProfiles.map(p => p.id)
    expect(linuxIds).toEqual(expect.arrayContaining([
      'default-shell',
      'codex',
      'claude-code',
      'gemini-cli',
      'opencode',
      'agy',
      'bash',
      'zsh',
    ]))
    expect(linuxIds).not.toContain('powershell')
  })

  test('merges valid custom JSON terminal profiles and ignores malformed entries', () => {
    expect(parseCustomTerminalProfiles('not json')).toEqual([])
    expect(parseCustomTerminalProfiles('{}')).toEqual([])

    const customJson = JSON.stringify([
      { id: 'codex', name: 'Codex Custom', command: 'C:\\tools\\codex.exe', args: ['--full-auto'], category: 'ai-agent' },
      { id: 'aider', name: 'Aider', command: 'aider', args: ['--model', 'sonnet'] },
      { id: '', name: 'Broken', command: 'foo' },
    ])
    const profiles = getTerminalProfiles('win32', customJson)
    const codex = profiles.find(p => p.id === 'codex')
    const aider = profiles.find(p => p.id === 'aider')

    expect(codex?.name).toBe('Codex Custom')
    expect(codex?.command).toBe('C:\\tools\\codex.exe')
    expect(codex?.args).toEqual(['--full-auto'])
    expect(aider?.command).toBe('aider')
  })
})
