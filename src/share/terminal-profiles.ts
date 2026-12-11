export interface TerminalProfile {
  id: string
  name: string
  command: string
  args?: string[]
  env?: Record<string, string>
  category: 'shell' | 'ai-agent'
  description?: string
  platforms?: Array<'win32' | 'darwin' | 'linux'>
}

export const BUILTIN_TERMINAL_PROFILES: TerminalProfile[] = [
  {
    id: 'default-shell',
    name: 'Default Shell',
    command: '',
    category: 'shell',
    description: 'Configured system shell',
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    command: 'codex',
    args: [],
    category: 'ai-agent',
    description: 'OpenAI Codex terminal agent CLI',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    command: 'claude',
    args: [],
    category: 'ai-agent',
    description: 'Anthropic Claude Code CLI',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    command: 'gemini',
    args: [],
    category: 'ai-agent',
    description: 'Google Gemini CLI agent',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    command: 'opencode',
    args: [],
    category: 'ai-agent',
    description: 'OpenCode terminal coding agent',
  },
  {
    id: 'agy',
    name: 'AGY CLI',
    command: 'agy',
    args: [],
    category: 'ai-agent',
    description: 'AGY terminal CLI agent',
  },
  {
    id: 'powershell',
    name: 'Windows PowerShell',
    command: 'powershell.exe',
    args: ['-NoLogo'],
    category: 'shell',
    platforms: ['win32'],
  },
  {
    id: 'pwsh',
    name: 'PowerShell 7 (pwsh)',
    command: 'pwsh.exe',
    args: ['-NoLogo'],
    category: 'shell',
    platforms: ['win32'],
  },
  {
    id: 'cmd',
    name: 'Command Prompt (CMD)',
    command: 'cmd.exe',
    args: [],
    category: 'shell',
    platforms: ['win32'],
  },
  {
    id: 'git-bash',
    name: 'Git Bash',
    command: 'C:\\Program Files\\Git\\bin\\bash.exe',
    args: ['--login', '-i'],
    category: 'shell',
    platforms: ['win32'],
  },
  {
    id: 'wsl',
    name: 'WSL',
    command: 'wsl.exe',
    args: [],
    category: 'shell',
    platforms: ['win32'],
  },
  {
    id: 'bash',
    name: 'Bash',
    command: 'bash',
    args: [],
    category: 'shell',
    platforms: ['linux', 'darwin'],
  },
  {
    id: 'zsh',
    name: 'Zsh',
    command: 'zsh',
    args: [],
    category: 'shell',
    platforms: ['linux', 'darwin'],
  },
]

export function parseCustomTerminalProfiles (rawJson?: string): TerminalProfile[] {
  if (!rawJson || typeof rawJson !== 'string' || !rawJson.trim()) {
    return []
  }

  try {
    const parsed = JSON.parse(rawJson)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .filter((item: any) => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.command === 'string')
      .map((item: any): TerminalProfile => ({
        id: item.id.trim(),
        name: item.name.trim(),
        command: item.command.trim(),
        args: Array.isArray(item.args) ? item.args.map((a: any) => String(a)) : [],
        env: item.env && typeof item.env === 'object' ? item.env : undefined,
        category: item.category === 'shell' ? 'shell' : 'ai-agent',
        description: typeof item.description === 'string' ? item.description : undefined,
      }))
      .filter(p => !!p.id && !!p.name)
  } catch {
    return []
  }
}

export function getTerminalProfiles (
  platform: 'win32' | 'darwin' | 'linux' = 'linux',
  customJson?: string
): TerminalProfile[] {
  const builtIns = BUILTIN_TERMINAL_PROFILES.filter(
    p => !p.platforms || p.platforms.includes(platform)
  )
  const customs = parseCustomTerminalProfiles(customJson)
  const merged = new Map<string, TerminalProfile>()
  for (const profile of builtIns) {
    merged.set(profile.id, profile)
  }
  for (const profile of customs) {
    merged.set(profile.id, profile)
  }
  return Array.from(merged.values())
}
