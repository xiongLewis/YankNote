import { describe, expect, test, vi } from 'vitest'

const state = vi.hoisted(() => ({
  appColorScheme: 'dark' as 'light' | 'dark',
  settings: {
    'preview.color-mode': 'light',
    'preview.theme-preset': 'github',
    'preview.font-size': 16,
    'preview.line-height': 1.75,
    'preview.heading-color': '#1d4ed8',
    'preview.code-theme': 'github',
    'preview.custom-css-file': '/themes/my-preview.css',
    'preview.custom-theme-dir': '/themes',
  } as Record<string, any>,
  iframe: null as any,
}))

vi.mock('@fe/services/theme', () => ({
  getColorScheme: vi.fn(() => state.appColorScheme),
}))

vi.mock('@fe/services/setting', () => ({
  getSetting: vi.fn((key: string, fallback?: any) => key in state.settings ? state.settings[key] : fallback),
}))

vi.mock('@fe/services/view', () => ({
  getRenderIframe: vi.fn(async () => state.iframe),
}))

import previewThemePlugin, { buildPreviewThemeCss, resolvePreviewColorScheme } from '../preview-theme'

describe('isolated preview-theme plugin', () => {
  test('resolves preview color scheme independently from editor scheme', () => {
    expect(resolvePreviewColorScheme('follow-app', 'dark')).toBe('dark')
    expect(resolvePreviewColorScheme('follow-app', 'light')).toBe('light')
    expect(resolvePreviewColorScheme('light', 'dark')).toBe('light')
    expect(resolvePreviewColorScheme('dark', 'light')).toBe('dark')
  })

  test('builds isolated CSS with typography, heading color, and preset styles', () => {
    const css = buildPreviewThemeCss({
      colorMode: 'light',
      preset: 'github',
      customCssFile: '',
      customThemeDir: '',
      fontSize: 17,
      lineHeight: 1.8,
      headingColor: '#1d4ed8',
      codeTheme: 'github',
      appColorScheme: 'dark',
    })
    expect(css).toContain('font-size: 17px')
    expect(css).toContain('line-height: 1.8')
    expect(css).toContain('#1d4ed8')
  })

  test('decouples preview light/dark mode from editor color scheme and injects isolated CSS into preview iframe', async () => {
    const hooks = new Map<string, Function>()
    const doc = document.implementation.createHTMLDocument('preview')
    state.iframe = { contentDocument: doc }
    state.appColorScheme = 'dark'

    const ctx: any = {
      registerHook: vi.fn((name: string, fn: Function) => hooks.set(name, fn)),
    }

    previewThemePlugin.register(ctx)

    // Dark editor, light preview
    hooks.get('VIEW_RENDER_IFRAME_READY')?.()
    await vi.waitFor(() => {
      expect(doc.documentElement.getAttribute('app-color-scheme')).toBe('light')
      expect(doc.documentElement.getAttribute('preview-theme')).toBe('github')
    })

    const styleEl = doc.getElementById('ce-preview-theme-style')
    expect(styleEl?.textContent).toContain('font-size: 16px')
    expect(styleEl?.textContent).toContain('line-height: 1.75')
    expect(styleEl?.textContent).toContain('#1d4ed8')

    const customLink = doc.getElementById('ce-preview-custom-css') as HTMLLinkElement | null
    expect(customLink).toBeTruthy()
    expect(customLink?.href).toContain('/api/community/preview-css?file=')

    // Light editor, dark preview
    state.appColorScheme = 'light'
    state.settings['preview.color-mode'] = 'dark'
    state.settings['preview.theme-preset'] = 'vscode'
    hooks.get('SETTING_CHANGED')?.({ changedKeys: ['preview.color-mode', 'preview.theme-preset'] })

    await vi.waitFor(() => {
      expect(doc.documentElement.getAttribute('app-color-scheme')).toBe('dark')
      expect(doc.documentElement.getAttribute('preview-theme')).toBe('vscode')
    })
  })
})
