import { reactive } from 'vue'
import * as api from '@fe/support/api'
import { JWT_TOKEN } from '@fe/support/args'
import * as setting from '@fe/services/setting'
import * as editorService from '@fe/services/editor'
import { ContentRightSide } from '@fe/services/workbench'
import { toggleContentRightSide } from '@fe/services/layout'

export type CommunityAITask = 'generate' | 'rewrite' | 'summarize' | 'translate' | 'code-gen' | 'code-explain'

export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
  createdAt: number
}

export interface KeyStatusResult {
  provider: string
  configured: boolean
  masked: string
}

export const communityAIState = reactive<{
  messages: ChatMessageItem[]
  streaming: boolean
  pendingTask: { task: CommunityAITask; instruction?: string } | null
}>({
  messages: [],
  streaming: false,
  pendingTask: null,
})

export function getActiveAIConfig () {
  return {
    provider: setting.getSetting('ai.provider', 'openai-compatible'),
    baseUrl: setting.getSetting('ai.base-url', 'https://api.openai.com/v1'),
    model: setting.getSetting('ai.model', 'gpt-4o-mini'),
    timeoutMs: setting.getSetting('ai.timeout-ms', 60000),
    temperature: setting.getSetting('ai.temperature', 0.4),
    systemPrompt: setting.getSetting(
      'ai.system-prompt',
      'You are a helpful technical writing and coding assistant inside Yank Note Community Edition. Respond concisely in Markdown.'
    ),
  }
}

export async function fetchAIKeyStatus (provider?: string): Promise<KeyStatusResult> {
  const active = provider || setting.getSetting('ai.provider', 'openai-compatible')
  const res = await api.fetchHttp(`/api/community/ai/key-status?provider=${encodeURIComponent(active)}`)
  return res.data
}

export async function saveAIKey (provider: string, apiKey: string): Promise<KeyStatusResult> {
  const res = await api.fetchHttp('/api/community/ai/key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, apiKey }),
  })
  return res.data
}

export async function testAIConnection (overrides: Record<string, any> = {}): Promise<{
  ok: boolean
  provider: string
  model: string
  latencyMs: number
  message: string
}> {
  const res = await api.fetchHttp('/api/community/ai/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...getActiveAIConfig(), ...overrides }),
  })
  return res.data
}

export async function streamAIChatRequest (
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
  overrides: Record<string, any> = {}
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (JWT_TOKEN) {
    headers.Authorization = 'Bearer ' + JWT_TOKEN
  }

  const response = await fetch('/api/community/ai/chat', {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      ...getActiveAIConfig(),
      ...overrides,
      messages,
    }),
  })

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => response.statusText)
    throw new Error(errText || `HTTP ${response.status}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let fullText = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      let evt: any
      try {
        evt = JSON.parse(trimmed)
      } catch {
        continue
      }
      if (evt.type === 'chunk' && typeof evt.content === 'string') {
        fullText += evt.content
        onChunk(evt.content)
      } else if (evt.type === 'error') {
        throw new Error(evt.message || 'AI streaming failed')
      }
    }
  }

  return fullText
}

export function buildTaskPrompt (task: CommunityAITask, userPrompt = ''): string {
  const extra = userPrompt.trim() ? `\n\nAdditional instructions: ${userPrompt.trim()}` : ''
  switch (task) {
    case 'generate':
      return `Generate well-structured Markdown content based on the provided context.${extra}`
    case 'rewrite':
      return `Rewrite and polish the provided text for clarity, structure, and tone while preserving its technical meaning. Return the improved Markdown directly.${extra}`
    case 'summarize':
      return `Provide a concise, well-organized Markdown summary with key takeaways.${extra}`
    case 'translate':
      return `Translate the provided text cleanly (Chinese <-> English unless another language is specified) while keeping code blocks and Markdown syntax intact.${extra}`
    case 'code-gen':
      return `Generate clean, idiomatic code in a fenced Markdown code block with brief usage notes.${extra}`
    case 'code-explain':
      return `Explain how the provided code works step by step, highlighting edge cases and potential improvements.${extra}`
  }
}

export function getEditorContextSnapshot (includeDoc: boolean, includeSelection: boolean): {
  selection: string
  document: string
} {
  let selection = ''
  let document = ''
  try {
    const editor = editorService.getEditor()
    if (editor) {
      const model = editor.getModel()
      if (model) {
        if (includeSelection) {
          const sel = editor.getSelection()
          if (sel && !sel.isEmpty()) {
            selection = model.getValueInRange(sel)
          }
        }
        if (includeDoc) {
          const full = model.getValue()
          // Cap document context at 24k chars to avoid exceeding model context windows
          document = full.length > 24000 ? `${full.slice(0, 24000)}\n\n...[truncated]` : full
        }
      }
    }
  } catch {
    // Editor may not be mounted yet
  }
  return { selection, document }
}

export function openCommunityAIPanel (task?: CommunityAITask, instruction?: string) {
  ContentRightSide.switchPanel('community-ai')
  toggleContentRightSide(true)
  if (task) {
    communityAIState.pendingTask = { task, instruction }
  }
}
