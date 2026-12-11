import { triggerHook } from '@fe/core/hook'
import { getPurchased } from '@fe/others/premium'
import { hasCommunityCapability } from '@fe/others/community'
import { isValidThemeName, resolveThemeDefinition } from '@fe/others/themes'
import type { ThemeName } from '@fe/types'
import * as storage from '@fe/utils/storage'
import * as ioc from '@fe/core/ioc'

export interface ThemeStyle {
  from: 'custom' | 'extension'
  name: string,
  css: string,
}

const APPLIED_UI_VAR_KEYS = ['--ce-editor-bg', '--ce-inline-code-bg', '--ce-inline-code-border']

function prefersDarkMode () {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/**
 * Get current theme name.
 * @returns
 */
export function getThemeName (): ThemeName {
  const theme = document.documentElement.getAttribute('app-theme')

  if (isValidThemeName(theme)) {
    return theme
  }

  const stored = storage.get<ThemeName>('app.theme', 'system')
  return isValidThemeName(stored) ? stored : 'system'
}

/**
 * Get current color schema.
 * @returns
 */
export function getColorScheme (): 'light' | 'dark' {
  const theme = getThemeName()
  return resolveThemeDefinition(theme, prefersDarkMode()).colorScheme
}

/**
 * Get active Monaco theme identifier for current theme.
 */
export function getMonacoThemeName (): string {
  const theme = getThemeName()
  return resolveThemeDefinition(theme, prefersDarkMode()).monacoThemeName
}

/**
 * Set theme.
 * @param name
 */
export function setTheme (name: ThemeName) {
  if (!getPurchased() && !hasCommunityCapability('themes')) {
    name = 'light'
  }

  if (!isValidThemeName(name)) {
    name = 'system'
  }

  const def = resolveThemeDefinition(name, prefersDarkMode())

  document.documentElement.setAttribute('app-theme', name)
  document.documentElement.setAttribute('app-color-scheme', def.colorScheme)
  document.documentElement.setAttribute('ce-theme', def.id)

  for (const key of APPLIED_UI_VAR_KEYS) {
    const val = def.uiVars?.[key]
    if (val) {
      document.documentElement.style.setProperty(key, val)
    } else {
      document.documentElement.style.removeProperty(key)
    }
  }

  triggerHook('THEME_CHANGE', { name })
  storage.set('app.theme', name)
}

/**
 * Add styles to page.
 * @param style
 * @return css dom
 */
export async function addStyles (style: string) {
  const css = document.createElement('style')
  css.id = 'style-' + Math.random().toString(36).slice(2, 9) + '-' + Date.now()
  css.innerHTML = style
  document.head.appendChild(css)

  return css
}

/**
 * Add style link to default preview.
 * @param href
 * @returns link dom
 */
export async function addStyleLink (href: string) {
  const link = document.createElement('link')
  link.id = 'link-' + Math.random().toString(36).slice(2, 9) + '-' + Date.now()
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)

  return link
}

/**
 * register theme style
 * @param style
 */
export function registerThemeStyle (style: ThemeStyle) {
  ioc.register('THEME_STYLES', style)
}

/**
 * get theme styles
 * @returns
 */
export function getThemeStyles (): ThemeStyle[] {
  return ioc.get('THEME_STYLES')
}

/**
 * remove theme styles
 * @param style
 */
export function removeThemeStyle (style: ThemeStyle | ((item: ThemeStyle) => boolean)) {
  if (typeof style === 'function') {
    ioc.removeWhen('THEME_STYLES', style)
  } else {
    ioc.remove('THEME_STYLES', (item: any) => item.from === style.from && item.name === style.name && item.css === style.css)
  }
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (getThemeName() === 'system' && !window.matchMedia('print').matches) {
    setTheme('system')
  }
})
