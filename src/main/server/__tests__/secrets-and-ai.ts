import * as os from 'os'
import * as path from 'path'
import * as fs from 'fs-extra'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { deleteSecret, getSecret, getSecretStatus, maskSecret, setSecret } from '../secrets'
import { buildProviderRequest, extractDeltaFromEvent, resolveAIConfig } from '../community-ai'

describe('local encrypted secrets and Community AI provider adapter', () => {
  let tmpDir = ''
  let secretsPath = ''

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'yn-ce-secrets-'))
    secretsPath = path.join(tmpDir, 'secrets.json')
  })

  afterEach(async () => {
    await fs.remove(tmpDir)
  })

  test('encrypts secrets at rest, masks status, and supports deletion', async () => {
    const status = setSecret('ai.apiKey.openai', 'sk-secret-1234567890abcd', secretsPath)
    expect(status.configured).toBe(true)
    expect(status.masked).toBe('sk-s****abcd')
    expect(maskSecret('short')).toBe('sh****')

    // Plaintext must never appear in the stored file
    const rawFile = await fs.readFile(secretsPath, 'utf8')
    expect(rawFile).not.toContain('sk-secret-1234567890abcd')

    expect(getSecret('ai.apiKey.openai', secretsPath)).toBe('sk-secret-1234567890abcd')
    expect(getSecretStatus('ai.apiKey.openai', secretsPath)).toEqual({
      configured: true,
      masked: 'sk-s****abcd',
    })

    deleteSecret('ai.apiKey.openai', secretsPath)
    expect(getSecret('ai.apiKey.openai', secretsPath)).toBe('')
    expect(getSecretStatus('ai.apiKey.openai', secretsPath)).toEqual({
      configured: false,
      masked: '',
    })
  })

  test('builds OpenAI-compatible and Gemini requests and parses streaming deltas', () => {
    const openaiCfg = resolveAIConfig({
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1/',
      model: 'deepseek-chat',
      apiKey: 'ds-key',
      temperature: 0.3,
      systemPrompt: 'Be concise.',
    })
    const openaiReq = buildProviderRequest(openaiCfg, [{ role: 'user', content: 'Hello' }], true)
    expect(openaiReq.url).toBe('https://api.deepseek.com/v1/chat/completions')
    expect(openaiReq.format).toBe('openai')
    expect(openaiReq.headers.Authorization).toBe('Bearer ds-key')
    expect(JSON.parse(openaiReq.body).messages[0]).toEqual({ role: 'system', content: 'Be concise.' })
    expect(extractDeltaFromEvent('openai', JSON.stringify({ choices: [{ delta: { content: 'Hi!' } }] }))).toBe('Hi!')
    expect(extractDeltaFromEvent('openai', '[DONE]')).toBe('')

    const geminiCfg = resolveAIConfig({
      provider: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-2.5-flash',
      apiKey: 'gem-key',
      temperature: 0.5,
      systemPrompt: 'Markdown only.',
    })
    const geminiReq = buildProviderRequest(geminiCfg, [{ role: 'user', content: 'Summarize' }], true)
    expect(geminiReq.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse')
    expect(geminiReq.format).toBe('gemini')
    expect(geminiReq.headers['x-goog-api-key']).toBe('gem-key')
    expect(extractDeltaFromEvent('gemini', JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Summary' }] } }],
    }))).toBe('Summary')
  })
})
