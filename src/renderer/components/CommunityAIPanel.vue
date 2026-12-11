<template>
  <div class="community-ai-panel">
    <div class="ai-header-bar">
      <div class="provider-meta">
        <span class="provider-badge">{{ aiConfig.provider }}</span>
        <span class="model-name" :title="aiConfig.model">{{ aiConfig.model }}</span>
      </div>
      <div class="header-actions">
        <button class="mini-btn" :title="$t('community.ai.api-key-label')" @click="showKeyConfig = !showKeyConfig">
          {{ keyStatus.configured ? 'Key ✓' : 'Key' }}
        </button>
        <button class="mini-btn" :disabled="testing" @click="handleTestConnection">
          {{ testing ? '...' : $t('community.ai.test-connection') }}
        </button>
        <button class="mini-btn" :title="$t('status-bar.setting')" @click="openAISettings">⚙</button>
      </div>
    </div>

    <div v-if="showKeyConfig" class="key-config-box">
      <div class="key-row">
        <label>{{ $t('community.ai.api-key-label') }} ({{ aiConfig.provider }})</label>
        <span v-if="keyStatus.configured" class="masked-key">{{ keyStatus.masked }}</span>
      </div>
      <div class="key-input-row">
        <input
          v-model="apiKeyInput"
          type="password"
          autocomplete="off"
          :placeholder="$t('community.ai.api-key-placeholder')"
          @keydown.enter="handleSaveKey"
        />
        <button class="mini-btn primary" @click="handleSaveKey">{{ $t('ok') }}</button>
        <button v-if="keyStatus.configured" class="mini-btn" @click="handleClearKey">×</button>
      </div>
    </div>

    <div class="quick-tasks">
      <button
        v-for="task in quickTasks"
        :key="task.id"
        class="task-btn"
        :disabled="communityAIState.streaming"
        @click="runQuickTask(task.id)"
      >{{ task.label }}</button>
    </div>

    <div ref="messagesRef" class="messages">
      <div v-if="!communityAIState.messages.length" class="empty-state">
        <div class="empty-title">{{ $t('community.ai.panel-title') }}</div>
        <div class="empty-hint">{{ $t('community.ai.provider-desc') }}</div>
      </div>
      <div
        v-for="msg in communityAIState.messages"
        :key="msg.id"
        :class="['message', msg.role, { error: msg.error }]"
      >
        <div class="message-role">
          <span>{{ msg.role === 'user' ? 'You' : aiConfig.model }}</span>
          <div v-if="msg.role === 'assistant' && msg.content && !msg.error" class="message-actions">
            <button class="msg-act" @click="insertToEditor(msg.content)">{{ $t('community.ai.insert-at-cursor') }}</button>
            <button class="msg-act" @click="replaceEditorSelection(msg.content)">{{ $t('community.ai.replace-selection') }}</button>
            <button class="msg-act" @click="copyResponse(msg.content)">{{ $t('community.ai.copy-response') }}</button>
          </div>
        </div>
        <div v-if="msg.role === 'assistant'" class="message-body markdown-preview" v-html="renderMarkdown(msg.content)" />
        <div v-else class="message-body user-text">{{ msg.content }}</div>
      </div>
    </div>

    <div class="composer">
      <div class="context-toggles">
        <label>
          <input type="checkbox" v-model="includeSelection" />
          <span>{{ $t('community.ai.use-selection-context') }}</span>
        </label>
        <label>
          <input type="checkbox" v-model="includeDoc" />
          <span>{{ $t('community.ai.use-doc-context') }}</span>
        </label>
      </div>
      <textarea
        v-model="promptInput"
        rows="3"
        :placeholder="$t('community.ai.input-placeholder')"
        @keydown="onComposerKeydown"
      />
      <div class="composer-actions">
        <button class="mini-btn" :disabled="!communityAIState.messages.length" @click="clearMessages">
          {{ $t('community.ai.clear') }}
        </button>
        <div class="right-btns">
          <button v-if="communityAIState.streaming" class="mini-btn danger" @click="stopStreaming">
            {{ $t('community.ai.stop') }}
          </button>
          <button v-else class="mini-btn primary" :disabled="!promptInput.trim()" @click="sendPrompt()">
            {{ $t('community.ai.send') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import { useI18n } from '@fe/services/i18n'
import { useToast } from '@fe/support/ui/toast'
import { registerHook, removeHook } from '@fe/core/hook'
import { getActionHandler } from '@fe/core/action'
import * as editorService from '@fe/services/editor'
import {
  buildTaskPrompt,
  communityAIState,
  fetchAIKeyStatus,
  getActiveAIConfig,
  getEditorContextSnapshot,
  saveAIKey,
  streamAIChatRequest,
  testAIConnection,
  type CommunityAITask,
  type KeyStatusResult,
} from '@fe/services/community-ai'

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })
const { $t } = useI18n()

const aiConfig = ref(getActiveAIConfig())
const keyStatus = ref<KeyStatusResult>({ provider: aiConfig.value.provider, configured: false, masked: '' })
const showKeyConfig = ref(false)
const apiKeyInput = ref('')
const testing = ref(false)
const promptInput = ref('')
const includeSelection = ref(true)
const includeDoc = ref(false)
const messagesRef = ref<HTMLElement>()

let abortController: AbortController | null = null

const quickTasks = computed(() => [
  { id: 'generate' as CommunityAITask, label: $t.value('community.ai.task-generate') },
  { id: 'rewrite' as CommunityAITask, label: $t.value('community.ai.task-rewrite') },
  { id: 'summarize' as CommunityAITask, label: $t.value('community.ai.task-summarize') },
  { id: 'translate' as CommunityAITask, label: $t.value('community.ai.task-translate') },
  { id: 'code-gen' as CommunityAITask, label: $t.value('community.ai.task-code-gen') },
  { id: 'code-explain' as CommunityAITask, label: $t.value('community.ai.task-code-explain') },
])

function renderMarkdown (text: string) {
  return md.render(text || '')
}

async function scrollToBottom () {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

async function refreshKeyStatus () {
  try {
    aiConfig.value = getActiveAIConfig()
    keyStatus.value = await fetchAIKeyStatus(aiConfig.value.provider)
  } catch {
    // Ignore transient load error
  }
}

async function handleSaveKey () {
  try {
    keyStatus.value = await saveAIKey(aiConfig.value.provider, apiKeyInput.value)
    apiKeyInput.value = ''
    useToast().show('info', $t.value('community.ai.api-key-saved'))
  } catch (error: any) {
    useToast().show('warning', error?.message || 'Failed to save API key')
  }
}

async function handleClearKey () {
  try {
    keyStatus.value = await saveAIKey(aiConfig.value.provider, '')
    apiKeyInput.value = ''
    useToast().show('info', 'API key removed')
  } catch (error: any) {
    useToast().show('warning', error?.message || 'Failed to clear API key')
  }
}

async function handleTestConnection () {
  testing.value = true
  try {
    const res = await testAIConnection()
    useToast().show('info', `${res.provider} / ${res.model} OK (${res.latencyMs}ms)`)
  } catch (error: any) {
    useToast().show('warning', error?.message || 'Connection failed')
  } finally {
    testing.value = false
  }
}

function openAISettings () {
  const handler = getActionHandler('setting.show')
  if (handler) {
    handler('ai')
  }
}

function stopStreaming () {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  communityAIState.streaming = false
}

function clearMessages () {
  stopStreaming()
  communityAIState.messages = []
}

async function sendPrompt (explicitPrompt?: string) {
  const text = (explicitPrompt ?? promptInput.value).trim()
  if (!text || communityAIState.streaming) return

  const snapshot = getEditorContextSnapshot(includeDoc.value, includeSelection.value)
  let composedUserContent = text
  if (snapshot.selection) {
    composedUserContent += `\n\n--- Selected Text ---\n${snapshot.selection}`
  }
  if (snapshot.document) {
    composedUserContent += `\n\n--- Current Document ---\n${snapshot.document}`
  }

  if (!explicitPrompt) {
    promptInput.value = ''
  }

  const userMsg = {
    id: `u-${Date.now()}`,
    role: 'user' as const,
    content: text,
    createdAt: Date.now(),
  }
  const assistantMsg = {
    id: `a-${Date.now() + 1}`,
    role: 'assistant' as const,
    content: '',
    error: false,
    createdAt: Date.now(),
  }

  communityAIState.messages.push(userMsg, assistantMsg)
  communityAIState.streaming = true
  await scrollToBottom()

  const historyMessages = communityAIState.messages
    .slice(0, -2)
    .filter(m => !m.error && m.content)
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content }))

  historyMessages.push({ role: 'user', content: composedUserContent })

  abortController = new AbortController()
  try {
    await streamAIChatRequest(
      historyMessages,
      (chunk) => {
        assistantMsg.content += chunk
        scrollToBottom()
      },
      abortController.signal
    )
    if (!assistantMsg.content) {
      assistantMsg.content = '(empty response)'
    }
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      if (!assistantMsg.content) {
        assistantMsg.content = '*(stopped)*'
      }
    } else {
      assistantMsg.error = true
      assistantMsg.content = error?.message || $t.value('community.ai.not-configured')
    }
  } finally {
    abortController = null
    communityAIState.streaming = false
    await scrollToBottom()
  }
}

function runQuickTask (task: CommunityAITask, instruction = '') {
  const prompt = buildTaskPrompt(task, instruction || promptInput.value)
  promptInput.value = ''
  sendPrompt(prompt)
}

function onComposerKeydown (e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    sendPrompt()
  }
}

function insertToEditor (content: string) {
  editorService.insert(content)
  useToast().show('info', $t.value('community.ai.insert-at-cursor'))
}

function replaceEditorSelection (content: string) {
  const editor = editorService.getEditor()
  if (!editor) return
  const selection = editor.getSelection()
  if (selection && !selection.isEmpty()) {
    editor.executeEdits('community-ai', [{
      range: selection,
      text: content,
      forceMoveMarkers: true,
    }])
  } else {
    editorService.insert(content)
  }
  useToast().show('info', $t.value('community.ai.replace-selection'))
}

async function copyResponse (content: string) {
  try {
    await navigator.clipboard.writeText(content)
    useToast().show('info', $t.value('community.ai.copy-response'))
  } catch {
    useToast().show('warning', 'Copy failed')
  }
}

function onSettingChanged ({ changedKeys }: { changedKeys: string[] }) {
  if (changedKeys.some(k => k.startsWith('ai.'))) {
    refreshKeyStatus()
  }
}

watch(
  () => communityAIState.pendingTask,
  (pending) => {
    if (pending) {
      const { task, instruction } = pending
      communityAIState.pendingTask = null
      includeSelection.value = true
      runQuickTask(task, instruction)
    }
  },
  { immediate: true }
)

onMounted(() => {
  refreshKeyStatus()
  registerHook('SETTING_CHANGED', onSettingChanged)
})

onUnmounted(() => {
  stopStreaming()
  removeHook('SETTING_CHANGED', onSettingChanged)
})
</script>

<style lang="scss" scoped>
.community-ai-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--g-color-98);
  color: var(--g-color-10);
  font-size: 13px;
}

.ai-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--g-color-88);
  background: var(--g-color-95);
  flex-shrink: 0;

  .provider-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .provider-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--g-color-86);
    color: var(--g-color-10);
    flex-shrink: 0;
  }

  .model-name {
    font-size: 12px;
    color: var(--g-color-30);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
}

.key-config-box {
  padding: 8px;
  border-bottom: 1px solid var(--g-color-88);
  background: var(--g-color-94);
  flex-shrink: 0;

  .key-row {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    margin-bottom: 4px;
    color: var(--g-color-30);
  }

  .masked-key {
    font-family: monospace;
  }

  .key-input-row {
    display: flex;
    gap: 4px;

    input {
      flex: 1;
      min-width: 0;
      padding: 4px 6px;
      border: 1px solid var(--g-color-80);
      border-radius: 3px;
      background: var(--g-color-98);
      color: var(--g-color-5);
      font-size: 12px;
    }
  }
}

.quick-tasks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--g-color-90);
  flex-shrink: 0;
}

.task-btn {
  padding: 2px 7px;
  font-size: 11px;
  border-radius: 3px;
  border: 1px solid var(--g-color-82);
  background: var(--g-color-95);
  color: var(--g-color-20);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--g-color-88);
    color: var(--g-color-0);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty-state {
  margin: auto;
  text-align: center;
  padding: 20px 12px;
  color: var(--g-color-45);

  .empty-title {
    font-size: 15px;
    font-weight: 600;
    margin-bottom: 6px;
    color: var(--g-color-20);
  }

  .empty-hint {
    font-size: 12px;
    line-height: 1.5;
  }
}

.message {
  border-radius: 5px;
  padding: 8px;
  border: 1px solid var(--g-color-88);
  background: var(--g-color-96);

  &.user {
    background: var(--g-color-92);
  }

  &.error {
    border-color: #d9534f;
    color: #c9302c;
  }

  .message-role {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    color: var(--g-color-40);
    margin-bottom: 6px;
    gap: 4px;
  }

  .message-actions {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }

  .msg-act {
    font-size: 11px;
    padding: 1px 5px;
    border: 1px solid var(--g-color-82);
    border-radius: 3px;
    background: var(--g-color-98);
    color: var(--g-color-20);
    cursor: pointer;

    &:hover {
      background: var(--g-color-86);
    }
  }

  .user-text {
    white-space: pre-wrap;
    word-break: break-word;
    line-height: 1.5;
  }

  .markdown-preview {
    line-height: 1.55;
    word-break: break-word;

    :deep(pre) {
      overflow-x: auto;
      padding: 8px;
      border-radius: 4px;
      background: var(--g-color-90);
      font-size: 12px;
    }

    :deep(code) {
      font-family: monospace;
      font-size: 12px;
    }

    :deep(p) {
      margin: 0 0 6px;
      &:last-child {
        margin-bottom: 0;
      }
    }
  }
}

.composer {
  border-top: 1px solid var(--g-color-86);
  padding: 8px;
  background: var(--g-color-96);
  flex-shrink: 0;

  .context-toggles {
    display: flex;
    gap: 10px;
    margin-bottom: 6px;
    font-size: 11px;
    color: var(--g-color-30);

    label {
      display: flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }
  }

  textarea {
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    min-height: 54px;
    max-height: 180px;
    padding: 6px 8px;
    border: 1px solid var(--g-color-80);
    border-radius: 4px;
    background: var(--g-color-99);
    color: var(--g-color-5);
    font-family: inherit;
    font-size: 13px;
  }

  .composer-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 6px;
  }

  .right-btns {
    display: flex;
    gap: 6px;
  }
}

.mini-btn {
  padding: 3px 8px;
  font-size: 12px;
  border-radius: 3px;
  border: 1px solid var(--g-color-80);
  background: var(--g-color-95);
  color: var(--g-color-15);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--g-color-88);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.primary {
    background: #2b7de9;
    border-color: #2b7de9;
    color: #fff;

    &:hover:not(:disabled) {
      background: #1c6cd5;
    }
  }

  &.danger {
    background: #d9534f;
    border-color: #d9534f;
    color: #fff;
  }
}
</style>
