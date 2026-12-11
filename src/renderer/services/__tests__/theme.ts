const mocks = vi.hoisted(() => ({
  purchased: true,
  communityThemesEnabled: true,
  triggerHook: vi.fn(),
  storage: new Map<string, unknown>(),
  ioc: new Map<string, any[]>(),
  mediaListeners: [] as Array<() => void>,
  printMatches: false,
  darkMatches: false,
}))

vi.mock('@fe/core/hook', () => ({
  triggerHook: mocks.triggerHook,
}))

vi.mock('@fe/others/premium', () => ({
  getPurchased: () => mocks.purchased,
}))

vi.mock('@fe/others/community', () => ({
  hasCommunityCapability: (key: string) => key === 'themes' ? mocks.communityThemesEnabled : true,
}))

vi.mock('@fe/utils/storage', () => ({
  get: vi.fn((key: string, fallback: unknown) => mocks.storage.has(key) ? mocks.storage.get(key) : fallback),
  set: vi.fn((key: string, value: unknown) => {
    mocks.storage.set(key, value)
  }),
}))

vi.mock('@fe/core/ioc', () => ({
  register: vi.fn((key: string, value: unknown) => {
    mocks.ioc.set(key, [...(mocks.ioc.get(key) || []), value])
  }),
  get: vi.fn((key: string) => mocks.ioc.get(key) || []),
  remove: vi.fn((key: string, valueOrPredicate: unknown) => {
    const values = mocks.ioc.get(key) || []
    const predicate = typeof valueOrPredicate === 'function'
      ? valueOrPredicate as (item: unknown) => boolean
      : (item: unknown) => item === valueOrPredicate
    mocks.ioc.set(key, values.filter(item => !predicate(item)))
  }),
  removeWhen: vi.fn((key: string, predicate: (item: unknown) => boolean) => {
    mocks.ioc.set(key, (mocks.ioc.get(key) || []).filter(item => !predicate(item)))
  }),
}))

beforeEach(() => {
  vi.resetModules()
  mocks.purchased = true
  mocks.communityThemesEnabled = true
  mocks.storage.clear()
  mocks.ioc.clear()
  mocks.mediaListeners = []
  mocks.printMatches = false
  mocks.darkMatches = false
  mocks.triggerHook.mockClear()
  document.head.innerHTML = ''
  document.documentElement.removeAttribute('app-theme')
  document.documentElement.removeAttribute('app-color-scheme')
  document.documentElement.removeAttribute('ce-theme')
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: query === 'print' ? mocks.printMatches : mocks.darkMatches,
    media: query,
    onchange: null,
    addEventListener: vi.fn((event: string, listener: () => void) => {
      if (event === 'change') {
        mocks.mediaListeners.push(listener)
      }
    }),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('reads explicit app theme or falls back to stored theme', async () => {
  const theme = await import('@fe/services/theme')

  expect(theme.getThemeName()).toBe('system')

  mocks.storage.set('app.theme', 'vscode-dark-plus')
  expect(theme.getThemeName()).toBe('vscode-dark-plus')

  document.documentElement.setAttribute('app-theme', 'light')
  expect(theme.getThemeName()).toBe('light')
})

test('resolves system color scheme and community preset color scheme', async () => {
  const theme = await import('@fe/services/theme')

  mocks.darkMatches = true
  expect(theme.getColorScheme()).toBe('dark')

  document.documentElement.setAttribute('app-theme', 'vscode-dark-plus')
  expect(theme.getColorScheme()).toBe('dark')
  expect(theme.getMonacoThemeName()).toBe('ce-vscode-dark-plus')

  document.documentElement.setAttribute('app-theme', 'solarized-light')
  expect(theme.getColorScheme()).toBe('light')
  expect(theme.getMonacoThemeName()).toBe('ce-solarized-light')
})

test('sets community themes without premium license and respects fallback gate', async () => {
  const theme = await import('@fe/services/theme')

  mocks.purchased = false
  theme.setTheme('vscode-dark-plus')

  expect(document.documentElement.getAttribute('app-theme')).toBe('vscode-dark-plus')
  expect(document.documentElement.getAttribute('app-color-scheme')).toBe('dark')
  expect(mocks.storage.get('app.theme')).toBe('vscode-dark-plus')
  expect(mocks.triggerHook).toHaveBeenLastCalledWith('THEME_CHANGE', { name: 'vscode-dark-plus' })

  mocks.communityThemesEnabled = false
  theme.setTheme('system')

  expect(document.documentElement.getAttribute('app-theme')).toBe('light')
  expect(mocks.storage.get('app.theme')).toBe('light')
})

test('adds inline and linked styles to document head', async () => {
  const theme = await import('@fe/services/theme')

  const style = await theme.addStyles('.a { color: red; }')
  const link = await theme.addStyleLink('data:text/css,.linked{}')

  expect(style.tagName).toBe('STYLE')
  expect(style.innerHTML).toBe('.a { color: red; }')
  expect(link.rel).toBe('stylesheet')
  expect(link.href).toContain('data:text/css')
  expect(document.head.children).toHaveLength(2)
})

test('registers, lists, and removes theme styles', async () => {
  const theme = await import('@fe/services/theme')
  const first = { from: 'custom' as const, name: 'first', css: '.first{}' }
  const second = { from: 'extension' as const, name: 'second', css: '.second{}' }

  theme.registerThemeStyle(first)
  theme.registerThemeStyle(second)
  expect(theme.getThemeStyles()).toStrictEqual([first, second])

  theme.removeThemeStyle(first)
  expect(theme.getThemeStyles()).toStrictEqual([second])

  theme.removeThemeStyle(item => item.name === 'second')
  expect(theme.getThemeStyles()).toStrictEqual([])
})

test('system media change reapplies system theme outside print mode', async () => {
  const theme = await import('@fe/services/theme')

  document.documentElement.setAttribute('app-theme', 'system')
  mocks.mediaListeners[0]()

  expect(mocks.triggerHook).toHaveBeenCalledWith('THEME_CHANGE', { name: 'system' })

  mocks.triggerHook.mockClear()
  mocks.printMatches = true
  mocks.mediaListeners[0]()

  expect(mocks.triggerHook).not.toHaveBeenCalled()
  expect(theme.getThemeName()).toBe('system')
})
