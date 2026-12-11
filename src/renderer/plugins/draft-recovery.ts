import { debounce } from 'lodash-es'
import type { Plugin } from '@fe/context'
import { deleteDraft, listDrafts, saveDraft, createHistorySnapshot } from '@fe/support/api'
import { getSetting } from '@fe/services/setting'
import { setValue, whenEditorReady } from '@fe/services/editor'

export default {
  name: 'draft-recovery',
  register: ctx => {
    if (ctx.args.FLAG_DEMO || ctx.args.MODE !== 'normal') {
      return
    }

    const makeDraftId = (repo: string, path: string) => `${repo}::${path}`

    const saveDraftDebounced = debounce(async () => {
      const file = ctx.store.state.currentFile
      if (!file || file.repo === ctx.args.HELP_REPO_NAME || ctx.store.getters.isSaved.value) {
        return
      }
      if (!ctx.editor.isDefault()) {
        return
      }
      try {
        await saveDraft({
          id: makeDraftId(file.repo, file.path),
          repo: file.repo,
          path: file.path,
          name: file.name,
          content: ctx.store.state.currentContent || '',
          updatedAt: Date.now(),
        })
      } catch (err) {
        console.warn('Failed to persist recovery draft:', err)
      }
    }, 3000)

    ctx.registerHook('EDITOR_CONTENT_CHANGE', () => {
      saveDraftDebounced()
    })

    ctx.registerHook('DOC_SAVED', async ({ doc }) => {
      if (!doc) return
      saveDraftDebounced.cancel()
      try {
        await deleteDraft(makeDraftId(doc.repo, doc.path))
      } catch {}
    })

    // Periodic auto-snapshot timer
    let snapshotTimer: ReturnType<typeof setInterval> | null = null
    let lastSnapshotHash = ''

    function setupSnapshotTimer () {
      if (snapshotTimer) {
        clearInterval(snapshotTimer)
        snapshotTimer = null
      }
      const intervalMinutes = Math.max(0, Number(getSetting('doc-history.auto-snapshot-interval', 0)) || 0)
      if (intervalMinutes <= 0) return

      snapshotTimer = setInterval(async () => {
        const file = ctx.store.state.currentFile
        const content = ctx.store.state.currentContent || ''
        if (!file || file.repo === ctx.args.HELP_REPO_NAME || !content) return
        const sig = `${file.repo}:${file.path}:${content.length}:${content.slice(0, 64)}`
        if (sig === lastSnapshotHash) return
        lastSnapshotHash = sig
        try {
          await createHistorySnapshot(file, content, 'Auto Snapshot')
        } catch (err) {
          console.warn('Auto snapshot failed:', err)
        }
      }, intervalMinutes * 60 * 1000)
    }

    ctx.registerHook('SETTING_FETCHED', setupSnapshotTimer)
    ctx.registerHook('SETTING_CHANGED', ({ changedKeys }) => {
      if (changedKeys.includes('doc-history.auto-snapshot-interval')) {
        setupSnapshotTimer()
      }
    })

    // Check orphaned crash-recovery drafts once editor is ready
    whenEditorReady().then(async () => {
      try {
        const drafts = await listDrafts()
        if (!Array.isArray(drafts) || drafts.length === 0) return

        const sorted = [...drafts].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        const latest = sorted[0]
        const confirm = await ctx.ui.useModal().confirm({
          title: ctx.i18n.t('community.draft.restore-title'),
          content: ctx.i18n.t('community.draft.restore-desc', String(sorted.length)) + `\n${latest.name || latest.path}`,
        })

        if (confirm) {
          await ctx.doc.switchDoc({
            type: 'file',
            repo: latest.repo,
            path: latest.path,
            name: latest.name || latest.path.split('/').pop() || 'draft.md',
          }, { force: true })
          setValue(latest.content)
          ctx.ui.useToast().show('info', ctx.i18n.t('community.draft.restored'))
          await deleteDraft(latest.id)
        } else {
          await deleteDraft('--all--')
        }
      } catch (err) {
        console.warn('Draft recovery check failed:', err)
      }
    })
  },
} as Plugin
