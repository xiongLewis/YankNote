import { Plugin } from '@fe/context'
import * as api from '@fe/support/api'

export default {
  name: 'status-bar-setting',
  register: ctx => {
    ctx.statusBar.tapMenus(menus => {
      menus['status-bar-setting'] = {
        id: 'status-bar-setting',
        position: 'left',
        tips: ctx.i18n.t('status-bar.setting'),
        icon: 'cog',
        onClick: () => ctx.setting.showSettingPanel(),
        order: -9999999999,
      }
    })

    ctx.action.registerAction({
      name: 'community.backup-config',
      description: ctx.i18n.t('community.migration.backup-now'),
      forUser: true,
      handler: async () => {
        const res = await api.backupConfigNow('manual')
        ctx.ui.useToast().show('info', `${ctx.i18n.t('community.migration.backup-success')}${res?.filename ? `: ${res.filename}` : ''}`)
      },
    })

    ctx.action.registerAction({
      name: 'community.migrate-legacy',
      description: ctx.i18n.t('community.migration.migrate-from-legacy'),
      forUser: true,
      handler: async () => {
        const status = await api.fetchMigrationStatus()
        if (!status?.legacyExists) {
          ctx.ui.useToast().show('warning', ctx.i18n.t('community.migration.no-legacy-found'))
          return
        }
        const ok = await ctx.ui.useModal().confirm({
          title: ctx.i18n.t('community.migration.title'),
          content: `${status.legacyDir} -> ${status.userDir}`,
        })
        if (!ok) return
        await api.migrateLegacyConfig({
          includeConfig: true,
          includeThemes: true,
          includeHistories: true,
          includePlugins: true,
          includeExtensions: false,
        })
        ctx.ui.useToast().show('info', ctx.i18n.t('community.migration.migration-success'))
        await ctx.setting.fetchSettings()
      },
    })
  }
} as Plugin
