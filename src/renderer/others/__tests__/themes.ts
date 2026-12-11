import { describe, expect, test, vi } from 'vitest'
import {
  BUILTIN_THEME_NAMES,
  COMMUNITY_THEMES,
  isValidThemeName,
  registerAllCommunityMonacoThemes,
  resolveThemeDefinition,
} from '../themes'

describe('community offline editor themes', () => {
  test('includes all required 12 theme choices including VSCode Dark+ exact palette', () => {
    expect(BUILTIN_THEME_NAMES).toEqual(expect.arrayContaining([
      'system',
      'light',
      'dark',
      'vscode-dark-plus',
      'vscode-light-plus',
      'one-dark',
      'github-light',
      'github-dark',
      'dracula',
      'monokai',
      'solarized-light',
      'solarized-dark',
    ]))

    const vsDark = COMMUNITY_THEMES['vscode-dark-plus']
    expect(vsDark.colorScheme).toBe('dark')
    expect(vsDark.monaco.colors['editor.background']).toBe('#1E1E1E')
    expect(vsDark.monaco.colors['editor.foreground']).toBe('#D4D4D4')
    expect(vsDark.monaco.colors['editorLineNumber.foreground']).toBe('#858585')

    const findRule = (token: string) => vsDark.monaco.rules.find(r => r.token === token)
    expect(findRule('keyword.md')?.foreground).toBe('569CD6')
    expect(findRule('variable.source')?.foreground).toBe('CE9178')
    expect(findRule('comment')?.foreground).toBe('6A9955')
    expect(findRule('string')?.foreground).toBe('CE9178')
    expect(findRule('keyword')?.foreground).toBe('569CD6')
    expect(findRule('number')?.foreground).toBe('B5CEA8')
  })

  test('resolves system preference and registers custom Monaco theme JSON safely', () => {
    expect(isValidThemeName('vscode-dark-plus')).toBe(true)
    expect(isValidThemeName('unknown-theme')).toBe(false)
    expect(resolveThemeDefinition('system', true).colorScheme).toBe('dark')
    expect(resolveThemeDefinition('system', false).colorScheme).toBe('light')

    const defineTheme = vi.fn()
    const monacoMock = { editor: { defineTheme } } as any

    const customName = registerAllCommunityMonacoThemes(monacoMock, JSON.stringify({
      base: 'vs-dark',
      rules: [{ token: 'comment', foreground: '888888' }],
      colors: { 'editor.background': '#111111' },
    }))
    expect(customName).toBe('ce-custom-theme')
    expect(defineTheme).toHaveBeenCalledWith('ce-custom-theme', expect.objectContaining({ base: 'vs-dark' }))

    const invalidName = registerAllCommunityMonacoThemes(monacoMock, '{bad json')
    expect(invalidName).toBeNull()
  })
})
