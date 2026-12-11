import type * as Monaco from 'monaco-editor'
import { debounce } from 'lodash-es'
import type { Plugin } from '@fe/context'
import { getSetting } from '@fe/services/setting'

export function findInlineCodeRanges (lines: string[]): Array<{ lineNumber: number; startColumn: number; endColumn: number }> {
  const ranges: Array<{ lineNumber: number; startColumn: number; endColumn: number }> = []
  let inFence = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const regex = /`([^`\n]+)`/g
    let match: RegExpExecArray | null
    while ((match = regex.exec(line)) !== null) {
      ranges.push({
        lineNumber: i + 1,
        startColumn: match.index + 1,
        endColumn: match.index + match[0].length + 1,
      })
    }
  }

  return ranges
}

export default {
  name: 'editor-inline-code-decoration',
  register: ctx => {
    ctx.theme.addStyles(`
      .monaco-editor .ce-inline-code-span {
        background-color: var(--ce-inline-code-bg, rgba(128, 128, 128, 0.16));
        border: 1px solid var(--ce-inline-code-border, rgba(128, 128, 128, 0.3));
        border-radius: 3px;
      }
    `)

    let decorations: Monaco.editor.IEditorDecorationsCollection | null = null

    const update = debounce((editor: Monaco.editor.IStandaloneCodeEditor, monaco: typeof Monaco) => {
      const model = editor.getModel()
      if (!model) return

      const enabled = getSetting('editor.inline-code-decoration', true)
      if (!enabled || model.getLanguageId() !== 'markdown') {
        decorations?.clear()
        return
      }

      // Skip very huge files to preserve smooth editing performance
      if (model.getLineCount() > 5000) {
        decorations?.clear()
        return
      }

      const ranges = findInlineCodeRanges(model.getLinesContent())
      const nextDecorations: Monaco.editor.IModelDeltaDecoration[] = ranges.map(r => ({
        range: new monaco.Range(r.lineNumber, r.startColumn, r.lineNumber, r.endColumn),
        options: {
          inlineClassName: 'ce-inline-code-span',
        },
      }))

      if (!decorations) {
        decorations = editor.createDecorationsCollection(nextDecorations)
      } else {
        decorations.set(nextDecorations)
      }
    }, 150)

    ctx.editor.whenEditorReady().then(({ editor, monaco }) => {
      const refresh = () => update(editor, monaco)
      refresh()
      editor.onDidChangeModel(refresh)
      editor.onDidChangeModelContent(refresh)
      ctx.registerHook('SETTING_CHANGED', ({ changedKeys }) => {
        if (changedKeys.includes('editor.inline-code-decoration')) {
          refresh()
        }
      })
    })
  },
} as Plugin
