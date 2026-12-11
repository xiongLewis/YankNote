import type { Plugin } from '@fe/context'
import type { ThemeName } from '@fe/types'
import { hasCommunityCapability } from '@fe/others/community'
import { BUILTIN_THEME_NAMES, COMMUNITY_THEMES } from '@fe/others/themes'

export default {
  name: 'status-bar-theme',
  register: ctx => {
    ctx.registerHook('THEME_CHANGE', () => {
      ctx.statusBar.refreshMenu()
    })

    const id = 'status-bar-theme'
    const actionName = 'plugin.status-bar-theme.switch'

    function getThemeLabel (theme: ThemeName) {
      return ctx.i18n.t(`community.themes.${theme}` as any) || (theme === 'system' ? 'System' : COMMUNITY_THEMES[theme]?.label || theme)
    }

    function selectTheme (nextTheme: ThemeName) {
      if (ctx.getPremium() || hasCommunityCapability('themes')) {
        ctx.theme.setTheme(nextTheme)
        ctx.setting.setSetting('theme', nextTheme)
        ctx.ui.useToast().show('info', ctx.i18n.t('status-bar.theme.tips', getThemeLabel(nextTheme)))
      } else {
        ctx.ui.useToast().show('warning', ctx.i18n.t('premium.need-purchase', 'Theme'))
        ctx.showPremium()
      }
    }

    function handler () {
      const theme = ctx.theme.getThemeName()
      const idx = BUILTIN_THEME_NAMES.indexOf(theme)
      const nextTheme = BUILTIN_THEME_NAMES[(idx + 1) % BUILTIN_THEME_NAMES.length]
      selectTheme(nextTheme)
    }

    ctx.statusBar.tapMenus(menus => {
      const theme = ctx.theme.getThemeName()
      const colorScheme = typeof ctx.theme.getColorScheme === 'function'
        ? ctx.theme.getColorScheme()
        : (theme === 'dark' ? 'dark' : 'light')
      const icon = theme === 'system'
        ? 'circle-half-stroke-solid'
        : colorScheme === 'dark'
          ? 'moon-solid'
          : 'sun-solid'

      menus[id] = {
        id,
        position: 'right',
        title: getThemeLabel(theme),
        tips: ctx.i18n.t('status-bar.theme.tips', getThemeLabel(theme)) + ' ' + ctx.keybinding.getKeysLabel(actionName),
        icon,
        list: BUILTIN_THEME_NAMES.map(item => ({
          id: `theme-${item}`,
          type: 'normal' as const,
          title: getThemeLabel(item),
          checked: item === theme,
          onClick: () => selectTheme(item),
        })),
      }
    })

    ctx.action.registerAction({
      name: actionName,
      handler,
      description: ctx.i18n.t('command-desc.plugin_status-bar-theme_switch'),
      forUser: true,
      forMcp: true,
      mcpDescription: 'Switch theme. No args. No return.',
    })
  }
} as Plugin
