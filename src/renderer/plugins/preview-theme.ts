import type { Plugin } from '@fe/context'
import { getColorScheme } from '@fe/services/theme'
import { getSetting } from '@fe/services/setting'
import { getRenderIframe } from '@fe/services/view'

export type PreviewColorMode = 'follow-app' | 'light' | 'dark'
export type PreviewPresetName = 'default' | 'github' | 'academic' | 'minimal' | 'solarized' | 'vscode'

const PREVIEW_STYLE_ID = 'ce-preview-theme-style'
const PREVIEW_CUSTOM_CSS_ID = 'ce-preview-custom-css'

export interface PreviewThemeConfig {
  colorMode: PreviewColorMode
  preset: PreviewPresetName
  customCssFile: string
  customThemeDir: string
  fontSize: number
  lineHeight: number
  headingColor: string
  codeTheme: 'default' | 'vscode-dark' | 'github' | 'soft'
  appColorScheme: 'light' | 'dark'
}

export function resolvePreviewColorScheme (mode: PreviewColorMode, appScheme: 'light' | 'dark'): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') {
    return mode
  }
  return appScheme
}

export function buildPreviewThemeCss (cfg: PreviewThemeConfig): string {
  const scheme = resolvePreviewColorScheme(cfg.colorMode, cfg.appColorScheme)
  const isDark = scheme === 'dark'

  const palettes: Record<PreviewPresetName, {
    bg: string
    fg: string
    heading: string
    codeBg: string
    codeFg: string
    preBg: string
    preFg: string
    border: string
    quoteBg: string
    quoteBorder: string
    tableHeaderBg: string
    link: string
  }> = {
    default: isDark
      ? {
          bg: '#1a1b1d',
          fg: '#e6e6e6',
          heading: '#f0f0f0',
          codeBg: 'rgba(110, 118, 129, 0.28)',
          codeFg: '#e6edf3',
          preBg: '#161b22',
          preFg: '#e6edf3',
          border: '#30363d',
          quoteBg: 'rgba(255, 255, 255, 0.03)',
          quoteBorder: '#3b434b',
          tableHeaderBg: '#22262c',
          link: '#58a6ff',
        }
      : {
          bg: '#ffffff',
          fg: '#24292f',
          heading: '#1f2328',
          codeBg: 'rgba(175, 184, 193, 0.2)',
          codeFg: '#24292f',
          preBg: '#f6f8fa',
          preFg: '#24292f',
          border: '#d0d7de',
          quoteBg: '#f6f8fa',
          quoteBorder: '#d0d7de',
          tableHeaderBg: '#f6f8fa',
          link: '#0969da',
        },
    github: isDark
      ? {
          bg: '#0d1117',
          fg: '#c9d1d9',
          heading: '#f0f6fc',
          codeBg: 'rgba(110, 118, 129, 0.4)',
          codeFg: '#c9d1d9',
          preBg: '#161b22',
          preFg: '#c9d1d9',
          border: '#30363d',
          quoteBg: 'rgba(110, 118, 129, 0.08)',
          quoteBorder: '#3b434b',
          tableHeaderBg: '#161b22',
          link: '#58a6ff',
        }
      : {
          bg: '#ffffff',
          fg: '#1f2328',
          heading: '#1f2328',
          codeBg: 'rgba(175, 184, 193, 0.22)',
          codeFg: '#1f2328',
          preBg: '#f6f8fa',
          preFg: '#1f2328',
          border: '#d0d7de',
          quoteBg: 'transparent',
          quoteBorder: '#d0d7de',
          tableHeaderBg: '#f6f8fa',
          link: '#0969da',
        },
    vscode: isDark
      ? {
          bg: '#1e1e1e',
          fg: '#d4d4d4',
          heading: '#569cd6',
          codeBg: 'rgba(206, 145, 120, 0.16)',
          codeFg: '#ce9178',
          preBg: '#181818',
          preFg: '#d4d4d4',
          border: '#3c3c3c',
          quoteBg: 'rgba(86, 156, 214, 0.08)',
          quoteBorder: '#569cd6',
          tableHeaderBg: '#252526',
          link: '#3794ff',
        }
      : {
          bg: '#ffffff',
          fg: '#1e1e1e',
          heading: '#005fb8',
          codeBg: 'rgba(163, 21, 21, 0.08)',
          codeFg: '#a31515',
          preBg: '#f3f3f3',
          preFg: '#1e1e1e',
          border: '#e5e5e5',
          quoteBg: '#f8f8f8',
          quoteBorder: '#005fb8',
          tableHeaderBg: '#f3f3f3',
          link: '#006ab1',
        },
    academic: isDark
      ? {
          bg: '#1c1b18',
          fg: '#e4dfd5',
          heading: '#f3efe6',
          codeBg: 'rgba(255, 255, 255, 0.08)',
          codeFg: '#e8c088',
          preBg: '#141310',
          preFg: '#e4dfd5',
          border: '#3d3930',
          quoteBg: 'rgba(255, 255, 255, 0.03)',
          quoteBorder: '#8c7a5b',
          tableHeaderBg: '#26241f',
          link: '#8ab4f8',
        }
      : {
          bg: '#fdfcf8',
          fg: '#222222',
          heading: '#111111',
          codeBg: '#f2efe9',
          codeFg: '#8f2d14',
          preBg: '#f5f2eb',
          preFg: '#222222',
          border: '#d6d0c4',
          quoteBg: '#f7f4ec',
          quoteBorder: '#8c7a5b',
          tableHeaderBg: '#f0ece1',
          link: '#1a4f8b',
        },
    minimal: isDark
      ? {
          bg: '#161618',
          fg: '#d8d8de',
          heading: '#ffffff',
          codeBg: '#26262b',
          codeFg: '#f2b880',
          preBg: '#1e1e22',
          preFg: '#d8d8de',
          border: '#2d2d33',
          quoteBg: 'transparent',
          quoteBorder: '#4c4c58',
          tableHeaderBg: '#222228',
          link: '#7aa2f7',
        }
      : {
          bg: '#fafafa',
          fg: '#2e2e32',
          heading: '#111114',
          codeBg: '#ededf0',
          codeFg: '#c7254e',
          preBg: '#f1f1f4',
          preFg: '#2e2e32',
          border: '#e2e2e8',
          quoteBg: 'transparent',
          quoteBorder: '#c5c5d0',
          tableHeaderBg: '#f0f0f4',
          link: '#2563eb',
        },
    solarized: isDark
      ? {
          bg: '#002b36',
          fg: '#93a1a1',
          heading: '#268bd2',
          codeBg: '#073642',
          codeFg: '#cb4b16',
          preBg: '#00212b',
          preFg: '#93a1a1',
          border: '#073642',
          quoteBg: '#073642',
          quoteBorder: '#2aa198',
          tableHeaderBg: '#073642',
          link: '#268bd2',
        }
      : {
          bg: '#fdf6e3',
          fg: '#586e75',
          heading: '#268bd2',
          codeBg: '#eee8d5',
          codeFg: '#cb4b16',
          preBg: '#eee8d5',
          preFg: '#586e75',
          border: '#ddd6c1',
          quoteBg: '#eee8d5',
          quoteBorder: '#2aa198',
          tableHeaderBg: '#eee8d5',
          link: '#268bd2',
        },
  }

  const p = palettes[cfg.preset] || palettes.default
  const headingColor = cfg.headingColor?.trim() || p.heading
  const fontSize = Math.max(12, Math.min(28, Number(cfg.fontSize) || 16))
  const lineHeight = Math.max(1.2, Math.min(2.6, Number(cfg.lineHeight) || 1.7))

  const codeBlockBg = cfg.codeTheme === 'vscode-dark'
    ? '#1E1E1E'
    : cfg.codeTheme === 'github'
      ? (isDark ? '#161B22' : '#F6F8FA')
      : cfg.codeTheme === 'soft'
        ? (isDark ? '#252932' : '#F3F4F6')
        : p.preBg

  const codeBlockFg = cfg.codeTheme === 'vscode-dark' ? '#D4D4D4' : p.preFg

  return `
    html, body, .markdown-view {
      background-color: ${p.bg} !important;
      color: ${p.fg} !important;
      color-scheme: ${scheme};
    }
    .markdown-view .markdown-body {
      color: ${p.fg};
      font-size: ${fontSize}px;
      line-height: ${lineHeight};
    }
    .markdown-view .markdown-body h1,
    .markdown-view .markdown-body h2,
    .markdown-view .markdown-body h3,
    .markdown-view .markdown-body h4,
    .markdown-view .markdown-body h5,
    .markdown-view .markdown-body h6 {
      color: ${headingColor};
      border-bottom-color: ${p.border};
    }
    .markdown-view .markdown-body a {
      color: ${p.link};
    }
    .markdown-view .markdown-body :not(pre) > code {
      background-color: ${p.codeBg};
      color: ${p.codeFg};
      border: 1px solid ${p.border};
      border-radius: 4px;
      padding: 0.12em 0.36em;
    }
    .markdown-view .markdown-body pre {
      background-color: ${codeBlockBg} !important;
      color: ${codeBlockFg};
      border: 1px solid ${p.border};
      border-radius: 6px;
    }
    .markdown-view .markdown-body blockquote {
      background-color: ${p.quoteBg};
      border-left: 4px solid ${p.quoteBorder};
      padding: 0.4em 1em;
      border-radius: 0 4px 4px 0;
    }
    .markdown-view .markdown-body table {
      border-collapse: collapse;
    }
    .markdown-view .markdown-body table th,
    .markdown-view .markdown-body table td {
      border-color: ${p.border};
    }
    .markdown-view .markdown-body table th {
      background-color: ${p.tableHeaderBg};
    }
    .markdown-view .markdown-body hr {
      background-color: ${p.border};
    }
  `
}

async function applyPreviewTheme () {
  try {
    const iframe = await getRenderIframe()
    const doc = iframe?.contentDocument
    if (!doc) return

    const colorMode = getSetting('preview.color-mode', 'follow-app') as PreviewColorMode
    const preset = getSetting('preview.theme-preset', 'default') as PreviewPresetName
    const customCssFile = getSetting('preview.custom-css-file', '') as string
    const customThemeDir = getSetting('preview.custom-theme-dir', '') as string
    const fontSize = getSetting('preview.font-size', 16) as number
    const lineHeight = getSetting('preview.line-height', 1.7) as number
    const headingColor = getSetting('preview.heading-color', '') as string
    const codeTheme = getSetting('preview.code-theme', 'default') as PreviewThemeConfig['codeTheme']
    const appColorScheme = getColorScheme()

    const resolvedScheme = resolvePreviewColorScheme(colorMode, appColorScheme)
    doc.documentElement.setAttribute('app-theme', resolvedScheme)
    doc.documentElement.setAttribute('app-color-scheme', resolvedScheme)
    doc.documentElement.setAttribute('preview-theme', preset)

    let styleEl = doc.getElementById(PREVIEW_STYLE_ID) as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = doc.createElement('style')
      styleEl.id = PREVIEW_STYLE_ID
      doc.head.appendChild(styleEl)
    }

    const shouldApplyOverride = colorMode !== 'follow-app' ||
      preset !== 'default' ||
      fontSize !== 16 ||
      lineHeight !== 1.7 ||
      Boolean(headingColor.trim()) ||
      codeTheme !== 'default'

    styleEl.textContent = shouldApplyOverride
      ? buildPreviewThemeCss({
        colorMode,
        preset,
        customCssFile,
        customThemeDir,
        fontSize,
        lineHeight,
        headingColor,
        codeTheme,
        appColorScheme,
      })
      : ''

    let customLink = doc.getElementById(PREVIEW_CUSTOM_CSS_ID) as HTMLLinkElement | null
    if (customCssFile?.trim()) {
      if (!customLink) {
        customLink = doc.createElement('link')
        customLink.id = PREVIEW_CUSTOM_CSS_ID
        customLink.rel = 'stylesheet'
        doc.head.appendChild(customLink)
      }
      const params = new URLSearchParams({
        file: customCssFile.trim(),
        dir: customThemeDir?.trim() || '',
        t: String(Date.now()),
      })
      customLink.href = `/api/community/preview-css?${params.toString()}`
    } else if (customLink) {
      customLink.remove()
    }
  } catch (error) {
    console.warn('Failed to apply preview theme:', error)
  }
}

export default {
  name: 'preview-theme',
  register: ctx => {
    ctx.registerHook('VIEW_RENDER_IFRAME_READY', () => {
      applyPreviewTheme()
    })

    ctx.registerHook('THEME_CHANGE', () => {
      applyPreviewTheme()
    })

    ctx.registerHook('SETTING_FETCHED', () => {
      applyPreviewTheme()
    })

    ctx.registerHook('SETTING_CHANGED', ({ changedKeys }) => {
      if (changedKeys.some(k => k.startsWith('preview.') || k === 'theme')) {
        applyPreviewTheme()
      }
    })
  },
} as Plugin
