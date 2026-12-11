import type * as Monaco from 'monaco-editor'
import type { ThemeName } from '@fe/types'

export type BuiltinThemePreset = Exclude<ThemeName, 'system'>

export interface CommunityThemeDefinition {
  id: BuiltinThemePreset
  label: string
  colorScheme: 'light' | 'dark'
  monacoThemeName: string
  monaco: Monaco.editor.IStandaloneThemeData
  uiVars?: Record<string, string>
}

export const BUILTIN_THEME_NAMES: ThemeName[] = [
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
]

export const COMMUNITY_THEMES: Record<BuiltinThemePreset, CommunityThemeDefinition> = {
  light: {
    id: 'light',
    label: 'Light',
    colorScheme: 'light',
    monacoThemeName: 'vs',
    monaco: {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '0062d1' },
        { token: 'attribute.name.html', foreground: '0062d1' },
        { token: 'attribute.value.html', foreground: 'e52a24' },
      ],
      colors: {
        'editor.background': '#ffffff',
        'minimap.background': '#f2f2f2',
        'editor.lineHighlightBackground': '#0000000f',
        'list.focusHighlightForeground': '#2aaaff',
      },
    },
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    colorScheme: 'dark',
    monacoThemeName: 'vs-dark',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#131416',
        'minimap.background': '#101113',
        'editor.lineHighlightBackground': '#ffffff13',
      },
    },
  },
  'vscode-dark-plus': {
    id: 'vscode-dark-plus',
    label: 'VSCode Dark+',
    colorScheme: 'dark',
    monacoThemeName: 'ce-vscode-dark-plus',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'D4D4D4', background: '1E1E1E' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'keyword.md', foreground: '569CD6', fontStyle: 'bold' },
        { token: 'keyword.control', foreground: 'C586C0' },
        { token: 'strong', foreground: '569CD6', fontStyle: 'bold' },
        { token: 'emphasis', foreground: 'D4D4D4', fontStyle: 'italic' },
        { token: 'variable', foreground: '9CDCFE' },
        { token: 'variable.source', foreground: 'CE9178' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'string.md', foreground: 'CE9178' },
        { token: 'string.link', foreground: '4EC9B0' },
        { token: 'string.target', foreground: 'CE9178' },
        { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'type', foreground: '4EC9B0' },
        { token: 'identifier', foreground: '9CDCFE' },
        { token: 'delimiter', foreground: 'D4D4D4' },
        { token: 'tag', foreground: '569CD6' },
        { token: 'attribute.name', foreground: '9CDCFE' },
        { token: 'attribute.value', foreground: 'CE9178' },
      ],
      colors: {
        'editor.background': '#1E1E1E',
        'editor.foreground': '#D4D4D4',
        'editorLineNumber.foreground': '#858585',
        'editorLineNumber.activeForeground': '#C6C6C6',
        'editor.lineHighlightBackground': '#2A2D2E',
        'editor.selectionBackground': '#264F78',
        'editor.inactiveSelectionBackground': '#3A3D41',
        'editorCursor.foreground': '#AEAFAD',
        'editorGutter.background': '#1E1E1E',
        'minimap.background': '#1E1E1E',
        'editorIndentGuide.background1': '#404040',
        'editorIndentGuide.activeBackground1': '#707070',
        'editorStickyScroll.background': '#252526',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#1E1E1E',
      '--ce-inline-code-bg': 'rgba(206, 145, 120, 0.14)',
      '--ce-inline-code-border': 'rgba(206, 145, 120, 0.35)',
    },
  },
  'vscode-light-plus': {
    id: 'vscode-light-plus',
    label: 'VSCode Light+',
    colorScheme: 'light',
    monacoThemeName: 'ce-vscode-light-plus',
    monaco: {
      base: 'vs',
      inherit: true,
      rules: [
        { token: '', foreground: '000000', background: 'FFFFFF' },
        { token: 'keyword', foreground: '0000FF' },
        { token: 'keyword.md', foreground: '800000', fontStyle: 'bold' },
        { token: 'strong', foreground: '000080', fontStyle: 'bold' },
        { token: 'string', foreground: 'A31515' },
        { token: 'variable.source', foreground: 'A31515' },
        { token: 'comment', foreground: '008000', fontStyle: 'italic' },
        { token: 'number', foreground: '098658' },
        { token: 'type', foreground: '267F99' },
      ],
      colors: {
        'editor.background': '#FFFFFF',
        'editor.foreground': '#000000',
        'editorLineNumber.foreground': '#237893',
        'editorLineNumber.activeForeground': '#0B216F',
        'editor.lineHighlightBackground': '#F3F3F3',
        'editor.selectionBackground': '#ADD6FF',
        'minimap.background': '#F8F8F8',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#FFFFFF',
      '--ce-inline-code-bg': 'rgba(163, 21, 21, 0.08)',
      '--ce-inline-code-border': 'rgba(163, 21, 21, 0.25)',
    },
  },
  'one-dark': {
    id: 'one-dark',
    label: 'One Dark',
    colorScheme: 'dark',
    monacoThemeName: 'ce-one-dark',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'ABB2BF', background: '282C34' },
        { token: 'keyword', foreground: 'C678DD' },
        { token: 'keyword.md', foreground: 'E06C75', fontStyle: 'bold' },
        { token: 'strong', foreground: 'D19A66', fontStyle: 'bold' },
        { token: 'string', foreground: '98C379' },
        { token: 'variable.source', foreground: '98C379' },
        { token: 'comment', foreground: '5C6370', fontStyle: 'italic' },
        { token: 'number', foreground: 'D19A66' },
        { token: 'type', foreground: 'E5C07B' },
      ],
      colors: {
        'editor.background': '#282C34',
        'editor.foreground': '#ABB2BF',
        'editorLineNumber.foreground': '#636D83',
        'editorLineNumber.activeForeground': '#ABB2BF',
        'editor.lineHighlightBackground': '#2C313C',
        'editor.selectionBackground': '#3E4451',
        'minimap.background': '#21252B',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#282C34',
      '--ce-inline-code-bg': 'rgba(152, 195, 121, 0.14)',
      '--ce-inline-code-border': 'rgba(152, 195, 121, 0.35)',
    },
  },
  'github-light': {
    id: 'github-light',
    label: 'GitHub Light',
    colorScheme: 'light',
    monacoThemeName: 'ce-github-light',
    monaco: {
      base: 'vs',
      inherit: true,
      rules: [
        { token: '', foreground: '24292F', background: 'FFFFFF' },
        { token: 'keyword', foreground: 'CF222E' },
        { token: 'keyword.md', foreground: '0550AE', fontStyle: 'bold' },
        { token: 'string', foreground: '0A3069' },
        { token: 'variable.source', foreground: '0550AE' },
        { token: 'comment', foreground: '6E7781', fontStyle: 'italic' },
        { token: 'number', foreground: '0550AE' },
      ],
      colors: {
        'editor.background': '#FFFFFF',
        'editor.foreground': '#24292F',
        'editorLineNumber.foreground': '#8C959F',
        'editor.lineHighlightBackground': '#F6F8FA',
        'editor.selectionBackground': '#B6E3FF',
        'minimap.background': '#F6F8FA',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#FFFFFF',
      '--ce-inline-code-bg': 'rgba(175, 184, 193, 0.2)',
      '--ce-inline-code-border': 'rgba(175, 184, 193, 0.4)',
    },
  },
  'github-dark': {
    id: 'github-dark',
    label: 'GitHub Dark',
    colorScheme: 'dark',
    monacoThemeName: 'ce-github-dark',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'C9D1D9', background: '0D1117' },
        { token: 'keyword', foreground: 'FF7B72' },
        { token: 'keyword.md', foreground: '79C0FF', fontStyle: 'bold' },
        { token: 'string', foreground: 'A5D6FF' },
        { token: 'variable.source', foreground: '79C0FF' },
        { token: 'comment', foreground: '8B949E', fontStyle: 'italic' },
        { token: 'number', foreground: '79C0FF' },
      ],
      colors: {
        'editor.background': '#0D1117',
        'editor.foreground': '#C9D1D9',
        'editorLineNumber.foreground': '#6E7681',
        'editor.lineHighlightBackground': '#161B22',
        'editor.selectionBackground': '#264F78',
        'minimap.background': '#0D1117',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#0D1117',
      '--ce-inline-code-bg': 'rgba(110, 118, 129, 0.28)',
      '--ce-inline-code-border': 'rgba(139, 148, 158, 0.35)',
    },
  },
  dracula: {
    id: 'dracula',
    label: 'Dracula',
    colorScheme: 'dark',
    monacoThemeName: 'ce-dracula',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'F8F8F2', background: '282A36' },
        { token: 'keyword', foreground: 'FF79C6' },
        { token: 'keyword.md', foreground: 'BD93F9', fontStyle: 'bold' },
        { token: 'string', foreground: 'F1FA8C' },
        { token: 'variable.source', foreground: '50FA7B' },
        { token: 'comment', foreground: '6272A4', fontStyle: 'italic' },
        { token: 'number', foreground: 'BD93F9' },
        { token: 'type', foreground: '8BE9FD' },
      ],
      colors: {
        'editor.background': '#282A36',
        'editor.foreground': '#F8F8F2',
        'editorLineNumber.foreground': '#6272A4',
        'editor.lineHighlightBackground': '#44475A66',
        'editor.selectionBackground': '#44475A',
        'minimap.background': '#21222C',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#282A36',
      '--ce-inline-code-bg': 'rgba(80, 250, 123, 0.12)',
      '--ce-inline-code-border': 'rgba(80, 250, 123, 0.32)',
    },
  },
  monokai: {
    id: 'monokai',
    label: 'Monokai',
    colorScheme: 'dark',
    monacoThemeName: 'ce-monokai',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'F8F8F2', background: '272822' },
        { token: 'keyword', foreground: 'F92672' },
        { token: 'keyword.md', foreground: '66D9EF', fontStyle: 'bold' },
        { token: 'string', foreground: 'E6DB74' },
        { token: 'variable.source', foreground: 'A6E22E' },
        { token: 'comment', foreground: '75715E', fontStyle: 'italic' },
        { token: 'number', foreground: 'AE81FF' },
        { token: 'type', foreground: '66D9EF' },
      ],
      colors: {
        'editor.background': '#272822',
        'editor.foreground': '#F8F8F2',
        'editorLineNumber.foreground': '#90908A',
        'editor.lineHighlightBackground': '#3E3D32',
        'editor.selectionBackground': '#49483E',
        'minimap.background': '#1E1F1C',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#272822',
      '--ce-inline-code-bg': 'rgba(166, 226, 46, 0.12)',
      '--ce-inline-code-border': 'rgba(166, 226, 46, 0.3)',
    },
  },
  'solarized-light': {
    id: 'solarized-light',
    label: 'Solarized Light',
    colorScheme: 'light',
    monacoThemeName: 'ce-solarized-light',
    monaco: {
      base: 'vs',
      inherit: true,
      rules: [
        { token: '', foreground: '657B83', background: 'FDF6E3' },
        { token: 'keyword', foreground: '859900' },
        { token: 'keyword.md', foreground: '268BD2', fontStyle: 'bold' },
        { token: 'string', foreground: '2AA198' },
        { token: 'variable.source', foreground: 'CB4B16' },
        { token: 'comment', foreground: '93A1A1', fontStyle: 'italic' },
        { token: 'number', foreground: 'D33682' },
      ],
      colors: {
        'editor.background': '#FDF6E3',
        'editor.foreground': '#657B83',
        'editorLineNumber.foreground': '#93A1A1',
        'editor.lineHighlightBackground': '#EEE8D5',
        'editor.selectionBackground': '#EEE8D5',
        'minimap.background': '#F5EFDC',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#FDF6E3',
      '--ce-inline-code-bg': 'rgba(203, 75, 22, 0.1)',
      '--ce-inline-code-border': 'rgba(203, 75, 22, 0.28)',
    },
  },
  'solarized-dark': {
    id: 'solarized-dark',
    label: 'Solarized Dark',
    colorScheme: 'dark',
    monacoThemeName: 'ce-solarized-dark',
    monaco: {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: '839496', background: '002B36' },
        { token: 'keyword', foreground: '859900' },
        { token: 'keyword.md', foreground: '268BD2', fontStyle: 'bold' },
        { token: 'string', foreground: '2AA198' },
        { token: 'variable.source', foreground: 'CB4B16' },
        { token: 'comment', foreground: '586E75', fontStyle: 'italic' },
        { token: 'number', foreground: 'D33682' },
      ],
      colors: {
        'editor.background': '#002B36',
        'editor.foreground': '#839496',
        'editorLineNumber.foreground': '#586E75',
        'editor.lineHighlightBackground': '#073642',
        'editor.selectionBackground': '#073642',
        'minimap.background': '#00212B',
      },
    },
    uiVars: {
      '--ce-editor-bg': '#002B36',
      '--ce-inline-code-bg': 'rgba(42, 161, 152, 0.16)',
      '--ce-inline-code-border': 'rgba(42, 161, 152, 0.35)',
    },
  },
}

export function isValidThemeName (name: unknown): name is ThemeName {
  return typeof name === 'string' && BUILTIN_THEME_NAMES.includes(name as ThemeName)
}

export function resolveThemeDefinition (name: ThemeName, prefersDark: boolean): CommunityThemeDefinition {
  if (name === 'system') {
    return prefersDark ? COMMUNITY_THEMES.dark : COMMUNITY_THEMES.light
  }

  return COMMUNITY_THEMES[name] || COMMUNITY_THEMES.light
}

export function registerAllCommunityMonacoThemes (monaco: typeof Monaco, customThemeJson?: string) {
  if (typeof monaco?.editor?.defineTheme !== 'function') {
    return null
  }

  Object.values(COMMUNITY_THEMES).forEach(def => {
    monaco.editor.defineTheme(def.monacoThemeName, def.monaco)
  })

  if (customThemeJson && customThemeJson.trim()) {
    try {
      const parsed = JSON.parse(customThemeJson)
      if (parsed && typeof parsed === 'object' && (parsed.base === 'vs' || parsed.base === 'vs-dark' || parsed.base === 'hc-black' || parsed.base === 'hc-light')) {
        monaco.editor.defineTheme('ce-custom-theme', {
          inherit: true,
          rules: [],
          colors: {},
          ...parsed,
        })
        return 'ce-custom-theme'
      }
    } catch (error) {
      console.warn('Invalid custom Monaco theme JSON:', error)
    }
  }

  return null
}
