import type { Plugin } from '@fe/context'
import CommunityAIPanel from '@fe/components/CommunityAIPanel.vue'
import { openCommunityAIPanel, streamAIChatRequest, type CommunityAITask } from '@fe/services/community-ai'
import { hasCommunityCapability } from '@fe/others/community'

export default {
  name: 'community-ai',
  register: ctx => {
    if (!hasCommunityCapability('communityAI')) {
      return
    }

    ctx.workbench.ContentRightSide.registerPanel({
      name: 'community-ai',
      displayName: ctx.i18n.t('community.ai.panel-title'),
      order: 60,
      keepAlive: true,
      component: CommunityAIPanel,
    })

    ctx.action.registerAction({
      name: 'community-ai.open',
      description: ctx.i18n.t('community.open-community-ai'),
      handler: (task?: CommunityAITask, instruction?: string) => {
        openCommunityAIPanel(task, instruction)
      },
      forUser: true,
    })

    ctx.action.registerAction({
      name: 'plugin.community-ai.toggle-panel',
      description: ctx.i18n.t('community.open-community-ai'),
      handler: () => {
        openCommunityAIPanel()
      },
      forUser: false,
    })

    ctx.statusBar.tapMenus(menus => {
      menus['status-bar-community-ai'] = {
        id: 'status-bar-community-ai',
        position: 'right',
        order: 45,
        title: 'AI',
        tips: ctx.i18n.t('community.open-community-ai'),
        onClick: () => openCommunityAIPanel(),
      }
    })

    ctx.editor.whenEditorReady().then(({ editor, monaco }) => {
      const selectionTasks: Array<{ id: CommunityAITask; labelKey: string }> = [
        { id: 'rewrite', labelKey: 'community.ai.task-rewrite' },
        { id: 'summarize', labelKey: 'community.ai.task-summarize' },
        { id: 'translate', labelKey: 'community.ai.task-translate' },
        { id: 'code-explain', labelKey: 'community.ai.task-code-explain' },
      ]

      for (const task of selectionTasks) {
        editor.addAction({
          id: `community-ai.${task.id}`,
          label: `${ctx.i18n.t('community.ai.panel-title')}: ${ctx.i18n.t(task.labelKey as any)}`,
          contextMenuGroupId: '9_community_ai',
          contextMenuOrder: 1,
          precondition: 'editorHasSelection',
          run: () => {
            openCommunityAIPanel(task.id)
          },
        })
      }

      // Opt-in inline completion (STRICTLY disabled by default via ai.inline-completion = false)
      monaco.languages.registerInlineCompletionsProvider('markdown', {
        provideInlineCompletions: async (model, position, _context, token) => {
          if (!ctx.setting.getSetting('ai.inline-completion', false)) {
            return { items: [] }
          }

          const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
          if (linePrefix.trim().length < 4) {
            return { items: [] }
          }

          const startLine = Math.max(1, position.lineNumber - 15)
          const prefixContext = model.getValueInRange({
            startLineNumber: startLine,
            startColumn: 1,
            endLineNumber: position.lineNumber,
            endColumn: position.column,
          })

          const controller = new AbortController()
          const disposable = token.onCancellationRequested(() => controller.abort())

          try {
            let suggestion = ''
            await streamAIChatRequest(
              [
                {
                  role: 'system',
                  content: 'Complete the next 1-2 short sentences or code lines seamlessly. Return ONLY the continuation text with no quotes or explanation.',
                },
                {
                  role: 'user',
                  content: prefixContext,
                },
              ],
              (chunk) => { suggestion += chunk },
              controller.signal,
              { temperature: 0.2, timeoutMs: 10000 }
            )

            const cleaned = suggestion.replace(/^\n+/, '').slice(0, 300)
            if (!cleaned || token.isCancellationRequested) {
              return { items: [] }
            }

            return {
              items: [{
                insertText: cleaned,
                range: new monaco.Range(
                  position.lineNumber,
                  position.column,
                  position.lineNumber,
                  position.column
                ),
              }],
            }
          } catch {
            return { items: [] }
          } finally {
            disposable.dispose()
          }
        },
        freeInlineCompletions: () => undefined,
      })
    })
  },
} as Plugin
