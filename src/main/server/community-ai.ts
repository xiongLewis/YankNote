import * as undici from 'undici'
import config from '../config'
import { getAction } from '../action'
import { getSecret, getSecretStatus, setSecret } from './secrets'

export type AIProviderId = 'openai-compatible' | 'gemini' | 'deepseek' | 'ollama' | 'lmstudio'

export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AIRequestConfig {
  provider: AIProviderId
  baseUrl: string
  model: string
  apiKey?: string
  temperature: number
  timeoutMs: number
  systemPrompt: string
}

export const PROVIDER_DEFAULTS: Record<AIProviderId, { baseUrl: string; model: string; requiresKey: boolean }> = {
  'openai-compatible': {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    requiresKey: true,
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    requiresKey: true,
  },
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    requiresKey: true,
  },
  ollama: {
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5:7b',
    requiresKey: false,
  },
  lmstudio: {
    baseUrl: 'http://127.0.0.1:1234/v1',
    model: 'local-model',
    requiresKey: false,
  },
}

export function getKeySecretName (provider: string): string {
  const safe = String(provider || 'openai-compatible').replace(/[^a-z0-9-_]/gi, '_')
  return `ai.apiKey.${safe}`
}

export function getStoredKeyStatus (provider?: string) {
  const activeProvider = (provider || config.get('ai.provider', 'openai-compatible')) as AIProviderId
  return {
    provider: activeProvider,
    ...getSecretStatus(getKeySecretName(activeProvider)),
  }
}

export function saveStoredKey (provider: string, apiKey: string) {
  const activeProvider = (provider || config.get('ai.provider', 'openai-compatible')) as AIProviderId
  return {
    provider: activeProvider,
    ...setSecret(getKeySecretName(activeProvider), apiKey),
  }
}

export function resolveAIConfig (overrides: Partial<AIRequestConfig> = {}): AIRequestConfig {
  const providerRaw = (overrides.provider || config.get('ai.provider', 'openai-compatible')) as AIProviderId
  const provider: AIProviderId = PROVIDER_DEFAULTS[providerRaw] ? providerRaw : 'openai-compatible'
  const defaults = PROVIDER_DEFAULTS[provider]

  const configuredBaseUrl = String(overrides.baseUrl ?? config.get('ai.base-url', '') ?? '').trim()
  const baseUrl = (configuredBaseUrl || defaults.baseUrl).replace(/\/+$/, '')
  const model = String(overrides.model ?? config.get('ai.model', '') ?? '').trim() || defaults.model
  const temperature = Number(overrides.temperature ?? config.get('ai.temperature', 0.4))
  const timeoutMs = Math.max(5000, Number(overrides.timeoutMs ?? config.get('ai.timeout-ms', 60000)))
  const systemPrompt = String(
    overrides.systemPrompt ??
    config.get('ai.system-prompt', 'You are a helpful technical writing and coding assistant inside Yank Note Community Edition. Respond concisely in Markdown.')
  )
  const apiKey = overrides.apiKey !== undefined
    ? overrides.apiKey
    : getSecret(getKeySecretName(provider))

  return {
    provider,
    baseUrl,
    model,
    apiKey,
    temperature: Number.isFinite(temperature) ? Math.min(2, Math.max(0, temperature)) : 0.4,
    timeoutMs: Number.isFinite(timeoutMs) ? timeoutMs : 60000,
    systemPrompt,
  }
}

export function buildProviderRequest (
  aiConfig: AIRequestConfig,
  messages: AIChatMessage[],
  stream = true
): {
  url: string
  headers: Record<string, string>
  body: string
  format: 'openai' | 'gemini'
} {
  const useGeminiNative = aiConfig.provider === 'gemini' && !aiConfig.baseUrl.includes('/openai')
  const effectiveMessages: AIChatMessage[] = []

  if (aiConfig.systemPrompt && !messages.some(m => m.role === 'system')) {
    effectiveMessages.push({ role: 'system', content: aiConfig.systemPrompt })
  }
  effectiveMessages.push(...messages)

  if (useGeminiNative) {
    const systemText = effectiveMessages
      .filter(m => m.role === 'system')
      .map(m => m.content)
      .join('\n\n')

    const contents = effectiveMessages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }))

    const endpoint = stream
      ? `${aiConfig.baseUrl}/models/${encodeURIComponent(aiConfig.model)}:streamGenerateContent?alt=sse`
      : `${aiConfig.baseUrl}/models/${encodeURIComponent(aiConfig.model)}:generateContent`

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (aiConfig.apiKey) {
      headers['x-goog-api-key'] = aiConfig.apiKey
    }

    const payload: Record<string, any> = {
      contents,
      generationConfig: {
        temperature: aiConfig.temperature,
      },
    }
    if (systemText) {
      payload.systemInstruction = { parts: [{ text: systemText }] }
    }

    return {
      url: endpoint,
      headers,
      body: JSON.stringify(payload),
      format: 'gemini',
    }
  }

  const endpoint = aiConfig.baseUrl.endsWith('/chat/completions')
    ? aiConfig.baseUrl
    : `${aiConfig.baseUrl}/chat/completions`

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (aiConfig.apiKey) {
    headers.Authorization = `Bearer ${aiConfig.apiKey}`
  }

  return {
    url: endpoint,
    headers,
    body: JSON.stringify({
      model: aiConfig.model,
      messages: effectiveMessages,
      temperature: aiConfig.temperature,
      stream,
    }),
    format: 'openai',
  }
}

export function extractDeltaFromEvent (format: 'openai' | 'gemini', rawData: string): string {
  const trimmed = rawData.trim()
  if (!trimmed || trimmed === '[DONE]') {
    return ''
  }
  try {
    const parsed = JSON.parse(trimmed)
    if (format === 'gemini') {
      const parts = parsed?.candidates?.[0]?.content?.parts
      if (Array.isArray(parts)) {
        return parts.map((p: any) => typeof p?.text === 'string' ? p.text : '').join('')
      }
      return ''
    }
    const delta = parsed?.choices?.[0]?.delta?.content
    if (typeof delta === 'string') {
      return delta
    }
    const messageContent = parsed?.choices?.[0]?.message?.content
    if (typeof messageContent === 'string') {
      return messageContent
    }
    return ''
  } catch {
    return ''
  }
}

async function getDispatcher (url: string) {
  const fn = getAction('get-proxy-dispatcher')
  if (typeof fn === 'function') {
    return fn(url)
  }
  return undefined
}

export async function testAIConnection (overrides: Partial<AIRequestConfig> = {}) {
  const aiConfig = resolveAIConfig(overrides)
  const defaults = PROVIDER_DEFAULTS[aiConfig.provider]
  if (defaults.requiresKey && !aiConfig.apiKey) {
    throw new Error(`API key is not configured for provider "${aiConfig.provider}".`)
  }

  const startedAt = Date.now()
  const req = buildProviderRequest(aiConfig, [{ role: 'user', content: 'Reply with OK.' }], false)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.min(aiConfig.timeoutMs, 20000))

  try {
    const dispatcher = await getDispatcher(req.url)
    const response = await undici.request(req.url, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      dispatcher,
      signal: controller.signal,
    })

    const text = await response.body.text()
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(`HTTP ${response.statusCode}: ${text.slice(0, 300)}`)
    }

    const preview = extractDeltaFromEvent(req.format, text) || 'Connected'
    return {
      ok: true,
      provider: aiConfig.provider,
      model: aiConfig.model,
      latencyMs: Date.now() - startedAt,
      message: preview.slice(0, 120),
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function streamAIChat (
  messages: AIChatMessage[],
  overrides: Partial<AIRequestConfig>,
  onChunk: (chunk: string) => void,
  externalSignal?: AbortSignal
): Promise<string> {
  const aiConfig = resolveAIConfig(overrides)
  const defaults = PROVIDER_DEFAULTS[aiConfig.provider]
  if (defaults.requiresKey && !aiConfig.apiKey) {
    throw new Error(`API key is not configured for provider "${aiConfig.provider}".`)
  }

  const req = buildProviderRequest(aiConfig, messages, true)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), aiConfig.timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  let fullText = ''
  try {
    const dispatcher = await getDispatcher(req.url)
    const response = await undici.request(req.url, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      dispatcher,
      signal: controller.signal,
    })

    if (response.statusCode < 200 || response.statusCode >= 300) {
      const errText = await response.body.text()
      throw new Error(`AI request failed (HTTP ${response.statusCode}): ${errText.slice(0, 400)}`)
    }

    const contentType = String(response.headers['content-type'] || '')
    if (!contentType.includes('text/event-stream') && contentType.includes('application/json')) {
      const raw = await response.body.text()
      const text = extractDeltaFromEvent(req.format, raw)
      if (text) {
        fullText += text
        onChunk(text)
      }
      return fullText
    }

    let buffer = ''
    for await (const rawChunk of response.body) {
      buffer += Buffer.from(rawChunk).toString('utf8')
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith(':')) continue
        const payload = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
        const delta = extractDeltaFromEvent(req.format, payload)
        if (delta) {
          fullText += delta
          onChunk(delta)
        }
      }
    }

    if (buffer.trim()) {
      const payload = buffer.trim().startsWith('data:') ? buffer.trim().slice(5).trim() : buffer.trim()
      const delta = extractDeltaFromEvent(req.format, payload)
      if (delta) {
        fullText += delta
        onChunk(delta)
      }
    }

    return fullText
  } finally {
    clearTimeout(timer)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}
