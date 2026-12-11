import { Fragment, h } from 'vue'
import dayjs from 'dayjs'
import type { Plugin } from '@fe/context'
import type { Doc } from '@fe/types'
import { getLogger } from '@fe/utils'

export default {
  name: 'watch-file-refresh',
  register: (ctx) => {
    if (ctx.args.FLAG_DEMO || ctx.args.MODE !== 'normal') {
      return
    }

    const logger = getLogger('watch-file-refresh')

    const AsyncLock = ctx.lib.asynclock
    const lock = new AsyncLock()

    type Awaited<T> = T extends PromiseLike<infer U> ? Awaited<U> : T;
    let handler: Awaited<ReturnType<typeof ctx.api.watchFs>> | null = null
    let conflictPromptOpen = false

    const handleExternalFileUpdate = async (currentFile: Doc) => {
      if (ctx.store.state.currentFile !== currentFile || !ctx.editor.isDefault()) {
        return
      }

      const currentFileSaved = ctx.store.getters.isSaved
      if (currentFileSaved.value) {
        await ctx.doc.switchDoc(currentFile, { force: true })
        return
      }

      if (conflictPromptOpen) {
        return
      }

      try {
        const disk = await ctx.api.readFile(currentFile)
        if (ctx.store.state.currentFile !== currentFile || disk.hash === currentFile.contentHash) {
          return
        }

        conflictPromptOpen = true
        const modal = ctx.ui.useModal()
        const confirmed = await modal.confirm({
          title: ctx.i18n.t('community.window.conflict-title'),
          content: ctx.i18n.t('community.window.conflict-desc', currentFile.name),
          action: h(Fragment, [
            h('button', {
              class: 'btn',
              onClick: () => modal.cancel?.(),
            }, ctx.i18n.t('community.window.conflict-keep-local')),
            h('button', {
              class: 'btn',
              onClick: () => {
                modal.cancel?.()
                ctx.action?.getActionHandler?.('plugin.text-comparator.open-text-comparator')?.()
              },
            }, ctx.i18n.t('community.window.conflict-compare')),
            h('button', {
              class: 'btn',
              onClick: async () => {
                modal.cancel?.()
                const ext = currentFile.path.includes('.') ? currentFile.path.slice(currentFile.path.lastIndexOf('.')) : '.md'
                const base = currentFile.path.includes('.') ? currentFile.path.slice(0, currentFile.path.lastIndexOf('.')) : currentFile.path
                const copyPath = `${base}.conflict-${dayjs().format('YYYYMMDD-HHmmss')}${ext}`
                await ctx.api.writeFile({ repo: currentFile.repo, path: copyPath, contentHash: 'new' }, ctx.store.state.currentContent || '')
                ctx.tree.refreshTree()
                ctx.ui.useToast().show('info', copyPath)
              },
            }, ctx.i18n.t('community.window.conflict-save-copy')),
            h('button', {
              class: 'btn primary',
              onClick: () => {
                modal.ok?.()
              },
            }, ctx.i18n.t('community.window.conflict-reload-disk')),
          ]),
        })

        if (confirmed && ctx.store.state.currentFile === currentFile) {
          ctx.store.state.currentContent = currentFile.content || ''
          await ctx.doc.switchDoc(currentFile, { force: true })
        }
      } finally {
        conflictPromptOpen = false
      }
    }

    function stopWatch () {
      logger.debug('stopWatch', !!handler)
      if (handler) {
        handler.abort()
        handler = null
      }
    }

    async function startWatch (doc: Doc) {
      if (doc.repo === ctx.args.HELP_REPO_NAME || ctx.args.MODE !== 'normal') {
        stopWatch()
        return
      }

      const { repo, path } = doc
      logger.debug('startWatch', repo, path)
      const watchHandler = await ctx.api.watchFs(
        repo,
        path,
        {
          awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 50 },
          alwaysStat: true,
          usePolling: ctx.env.isWindows, // fix parent folder rename / delete on Windows https://github.com/paulmillr/chokidar/issues/664
        },
        payload => {
          logger.debug('startWatch onResult', payload)
          if (payload.eventName === 'ready') {
            return
          }

          const currentFile = ctx.store.state.currentFile
          if (
            currentFile &&
            currentFile.stat &&
            payload.stats &&
            currentFile?.absolutePath === ctx.utils.path.normalizeSep(payload.path)
          ) {
            const remoteFileUpdated = payload.stats.mtimeMs > currentFile.stat.mtime
            const currentFileSaved = ctx.store.getters.isSaved

            logger.debug('startWatch onResult', { remoteFileUpdated, currentFileSaved })
            if (remoteFileUpdated && ctx.editor.isDefault()) {
              handleExternalFileUpdate(currentFile)
            }
          } else {
            logger.debug('startWatch onResult abort watch')
            watchHandler?.abort()
          }
        },
        async error => {
          logger.error('startWatch error', error)

          // ignore system error
          if ((error as any)?.syscall) {
            return
          }

          // retry watch then other error occurred
          await ctx.utils.sleep(2000)
          triggerWatchFile(ctx.store.state.currentFile)
        }
      )

      handler = watchHandler
    }

    async function triggerWatchFile (doc?: Doc | null) {
      lock.acquire('triggerWatch', async (done) => {
        logger.debug('triggerWatch', !!doc)
        stopWatch()
        try {
          if (doc && ctx.doc.isSameFile(doc, ctx.store.state.currentFile)) {
            await startWatch(doc)
          }
        } finally {
          done()
        }
      })
    }

    ctx.registerHook('DOC_SWITCHED', ({ doc }) => {
      triggerWatchFile(doc)
    })
  }
} as Plugin
