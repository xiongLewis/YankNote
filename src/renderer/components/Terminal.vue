<template>
  <div class="terminal">
    <div class="terminal-toolbar">
      <div class="session-tabs">
        <div
          v-for="session in sessions"
          :key="session.id"
          :class="['session-tab', { active: session.id === activeSessionId }]"
          @click="switchSession(session.id)"
        >
          <span class="tab-label">{{ session.title }}</span>
          <span
            v-if="sessions.length > 1"
            class="tab-close"
            :title="t('community.terminal.close-session')"
            @click.stop="closeSession(session.id)"
          >×</span>
        </div>
      </div>

      <div class="terminal-controls">
        <select v-model="selectedProfileId" class="profile-select" :title="t('community.terminal.profile')">
          <optgroup label="Shell">
            <option v-for="p in shellProfiles" :key="p.id" :value="p.id">{{ p.name }}</option>
          </optgroup>
          <optgroup label="AI Agent CLI">
            <option v-for="p in agentProfiles" :key="p.id" :value="p.id">{{ p.name }}</option>
          </optgroup>
        </select>
        <button class="term-btn" :title="t('community.terminal.new-session')" @click="createSession(selectedProfileId)">
          + {{ t('community.terminal.new-session') }}
        </button>
        <button class="term-btn" :title="t('community.terminal.restart-session')" @click="restartActiveSession">
          ↻
        </button>
        <button class="term-btn" :title="t('community.terminal.stop-session')" @click="stopActiveSession">
          ■
        </button>
        <button class="term-btn" :title="t('community.terminal.send-file-path')" @click="sendCurrentFilePath">
          Path
        </button>
        <button class="term-btn" :title="t('community.terminal.send-selection')" @click="sendEditorSelection">
          Sel→
        </button>
        <button class="term-btn" :title="t('community.terminal.insert-output')" @click="insertTerminalSelection">
          ←Doc
        </button>
        <button class="term-btn hide hide-btn" :title="t('close')" @click="$emit('hide')">
          <SvgIcon style="width: 14px; height: 14px" name="chevron-down" />
        </button>
      </div>
    </div>

    <div class="terminal-panes">
      <div
        v-for="session in sessions"
        :key="session.id"
        v-show="session.id === activeSessionId"
        class="terminal-pane"
      >
        <x-term :ref="(el) => setSessionRef(session.id, el)" />
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, nextTick, onBeforeMount, onBeforeUnmount, ref } from 'vue'
import { getLogger, sleep } from '@fe/utils'
import { registerAction, removeAction } from '@fe/core/action'
import { registerHook, removeHook } from '@fe/core/hook'
import { FLAG_DISABLE_XTERM } from '@fe/support/args'
import { isMacOS, isWindows } from '@fe/support/env'
import { toggleXterm } from '@fe/services/layout'
import { getSetting } from '@fe/services/setting'
import { useI18n } from '@fe/services/i18n'
import { useModal } from '@fe/support/ui/modal'
import { useToast } from '@fe/support/ui/toast'
import * as editorService from '@fe/services/editor'
import { getTerminalProfiles, type TerminalProfile } from '@share/terminal-profiles'
import type { Components } from '@fe/types'
import SvgIcon from './SvgIcon.vue'
import XTerm from './Xterm.vue'
import store from '@fe/support/store'

const logger = getLogger('component-terminal')

interface TerminalSession {
  id: string
  title: string
  profileId: string
  command: string
  args: string[]
  env?: Record<string, string>
  cwd: string
  initialized: boolean
}

export default defineComponent({
  name: 'terminal',
  components: { SvgIcon, XTerm },
  setup () {
    const { t } = useI18n()
    const platform = isWindows ? 'win32' : (isMacOS ? 'darwin' : 'linux')

    const customProfilesJson = ref(getSetting('terminal.profiles', ''))
    const profiles = computed<TerminalProfile[]>(() => getTerminalProfiles(platform, customProfilesJson.value))
    const shellProfiles = computed(() => profiles.value.filter(p => p.category === 'shell'))
    const agentProfiles = computed(() => profiles.value.filter(p => p.category === 'ai-agent'))

    const selectedProfileId = ref('default-shell')
    const sessions = ref<TerminalSession[]>([])
    const activeSessionId = ref('')
    const sessionRefs = new Map<string, Components.XTerm.Ref>()

    let sessionSeq = 1

    function setSessionRef (id: string, el: any) {
      if (el) {
        sessionRefs.set(id, el as Components.XTerm.Ref)
      } else {
        sessionRefs.delete(id)
      }
    }

    function getWorkingDir (explicitCwd?: string) {
      if (explicitCwd) return explicitCwd
      return store.state.currentRepo?.path || ''
    }

    function getActiveSession () {
      return sessions.value.find(s => s.id === activeSessionId.value) || sessions.value[0] || null
    }

    function getActiveXterm () {
      const session = getActiveSession()
      return session ? sessionRefs.get(session.id) || null : null
    }

    async function initSession (session: TerminalSession, opts?: Components.XTerm.InitOpts) {
      await nextTick()
      const refXterm = sessionRefs.get(session.id)
      if (!refXterm) return

      session.initialized = true
      refXterm.init({
        ...opts,
        cwd: opts?.cwd || session.cwd || getWorkingDir(),
        command: opts?.command ?? (session.command || undefined),
        args: opts?.args ?? (session.args.length ? session.args : undefined),
        env: { ...(session.env || {}), ...(opts?.env || {}) },
        onDisconnect: () => {
          session.initialized = false
          if (sessions.value.length <= 1) {
            toggleXterm(false)
          }
        },
      })
    }

    async function createSession (profileId = 'default-shell', opts?: Components.XTerm.InitOpts) {
      if (FLAG_DISABLE_XTERM) {
        logger.warn('terminal disabled')
        return null
      }

      const profile = profiles.value.find(p => p.id === profileId) || profiles.value[0]
      const seq = sessionSeq++
      const session: TerminalSession = {
        id: `term-${Date.now()}-${seq}`,
        title: `${profile?.name || 'Shell'} #${seq}`,
        profileId: profile?.id || 'default-shell',
        command: opts?.command ?? profile?.command ?? '',
        args: opts?.args ?? [...(profile?.args || [])],
        env: { ...(profile?.env || {}), ...(opts?.env || {}) },
        cwd: getWorkingDir(opts?.cwd),
        initialized: false,
      }

      sessions.value.push(session)
      activeSessionId.value = session.id
      toggleXterm(true)
      await initSession(session, opts)
      return session
    }

    async function switchSession (id: string) {
      activeSessionId.value = id
      await nextTick()
      const refXterm = sessionRefs.get(id)
      refXterm?.fit()
    }

    function closeSession (id: string) {
      const refXterm = sessionRefs.get(id)
      refXterm?.dispose()
      sessionRefs.delete(id)
      const idx = sessions.value.findIndex(s => s.id === id)
      if (idx >= 0) {
        sessions.value.splice(idx, 1)
      }
      if (activeSessionId.value === id) {
        activeSessionId.value = sessions.value[Math.max(0, idx - 1)]?.id || ''
      }
      if (!sessions.value.length) {
        toggleXterm(false)
      }
    }

    async function restartActiveSession () {
      const session = getActiveSession()
      if (!session) {
        await createSession(selectedProfileId.value)
        return
      }
      const refXterm = sessionRefs.get(session.id)
      refXterm?.dispose()
      session.cwd = getWorkingDir()
      await nextTick()
      await initSession(session)
    }

    function stopActiveSession () {
      const refXterm = getActiveXterm()
      refXterm?.input('\x03', false)
    }

    function init (opts?: Components.XTerm.InitOpts) {
      if (FLAG_DISABLE_XTERM) {
        logger.warn('terminal disabled')
        return
      }

      if (!sessions.value.length) {
        createSession(opts?.profileId || selectedProfileId.value, opts)
        return
      }

      const active = getActiveSession()
      if (active) {
        initSession(active, opts)
      }
    }

    function input (data: string, addNewLine?: boolean) {
      getActiveXterm()?.input(data, addNewLine)
    }

    async function confirmAutoRunIfNeeded (previewCommand: string): Promise<boolean> {
      if (!getSetting('terminal.confirm-run', true)) {
        return true
      }
      const snippet = previewCommand.length > 180 ? `${previewCommand.slice(0, 180)}...` : previewCommand
      return !!(await useModal().confirm({
        title: t('community.terminal.confirm-run'),
        content: snippet,
      }))
    }

    async function runInXterm (cmd: { code: string, start?: string, exit?: string } | string) {
      if (FLAG_DISABLE_XTERM) {
        logger.warn('terminal disabled')
        return
      }

      const normalized = typeof cmd === 'string' ? { code: cmd } : cmd

      toggleXterm(true)

      if (!sessions.value.length) {
        await createSession('default-shell')
      } else {
        await nextTick()
        const active = getActiveSession()
        if (active && !active.initialized) {
          await initSession(active)
        }
      }

      if (normalized.start) {
        input(normalized.start, true)
        // wait for child process ready.
        await sleep(400)
      }

      normalized.code.split('\n').forEach(x => {
        input(x, true)
      })

      if (normalized.exit) {
        input(normalized.exit, true)
      }
    }

    async function sendCurrentFilePath () {
      const repoPath = store.state.currentRepo?.path || ''
      const filePath = store.state.currentFile?.path || ''
      if (!filePath) {
        useToast().show('warning', 'No active file')
        return
      }
      const sep = isWindows ? '\\' : '/'
      const fullPath = repoPath
        ? `${repoPath.replace(/[\\/]+$/, '')}${sep}${filePath.replace(/^[/\\]+/, '').replace(/\//g, sep)}`
        : filePath

      toggleXterm(true)
      if (!sessions.value.length) {
        await createSession(selectedProfileId.value)
        await sleep(250)
      }
      const quoted = /\s/.test(fullPath) ? `"${fullPath}"` : fullPath
      input(`${quoted} `, false)
    }

    async function sendEditorSelection () {
      const editor = editorService.getEditor()
      const selection = editor?.getSelection()
      const text = selection && !selection.isEmpty()
        ? editor?.getModel()?.getValueInRange(selection) || ''
        : ''
      if (!text.trim()) {
        useToast().show('warning', 'No text selected in editor')
        return
      }
      if (!(await confirmAutoRunIfNeeded(text))) {
        return
      }
      toggleXterm(true)
      if (!sessions.value.length) {
        await createSession(selectedProfileId.value)
        await sleep(250)
      }
      input(text, false)
    }

    function insertTerminalSelection () {
      const xterm = getActiveXterm()?.getXterm()
      const selected = xterm?.getSelection() || ''
      if (!selected) {
        useToast().show('warning', 'Select text in the terminal first')
        return
      }
      editorService.insert(selected)
      useToast().show('info', t('community.terminal.insert-output'))
    }

    function onSettingChanged ({ changedKeys }: { changedKeys: string[] }) {
      if (changedKeys.includes('terminal.profiles')) {
        customProfilesJson.value = getSetting('terminal.profiles', '')
      }
    }

    onBeforeMount(() => {
      registerHook('SETTING_CHANGED', onSettingChanged)
      registerAction({ name: 'xterm.run', handler: runInXterm })
      registerAction({ name: 'xterm.init', handler: init })
      registerAction({
        name: 'xterm.new-session',
        description: t('community.terminal.new-session'),
        handler: (profileId?: string) => createSession(profileId || selectedProfileId.value),
        forUser: true,
      })
      registerAction({
        name: 'xterm.send-file-path',
        description: t('community.terminal.send-file-path'),
        handler: sendCurrentFilePath,
        forUser: true,
      })
      registerAction({
        name: 'xterm.send-selection',
        description: t('community.terminal.send-selection'),
        handler: sendEditorSelection,
        forUser: true,
      })
      registerAction({
        name: 'xterm.insert-output',
        description: t('community.terminal.insert-output'),
        handler: insertTerminalSelection,
        forUser: true,
      })
    })

    onBeforeUnmount(() => {
      removeHook('SETTING_CHANGED', onSettingChanged)
      removeAction('xterm.run')
      removeAction('xterm.init')
      removeAction('xterm.new-session')
      removeAction('xterm.send-file-path')
      removeAction('xterm.send-selection')
      removeAction('xterm.insert-output')
      for (const refXterm of sessionRefs.values()) {
        refXterm?.dispose?.()
      }
      sessionRefs.clear()
    })

    return {
      t,
      sessions,
      activeSessionId,
      selectedProfileId,
      shellProfiles,
      agentProfiles,
      setSessionRef,
      createSession,
      switchSession,
      closeSession,
      restartActiveSession,
      stopActiveSession,
      sendCurrentFilePath,
      sendEditorSelection,
      insertTerminalSelection,
    }
  },
})
</script>

<style scoped>
.terminal {
  box-sizing: border-box;
  background: var(--g-color-98);
  border: 1px solid var(--g-color-88);
  border-right: 0;
  flex: 0 0 auto;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.terminal-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  height: 28px;
  padding: 0 6px;
  background: var(--g-color-94);
  border-bottom: 1px solid var(--g-color-86);
  flex-shrink: 0;
  user-select: none;
}

.session-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  min-width: 0;
  flex: 1;
}

.session-tab {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  font-size: 11px;
  border-radius: 3px;
  cursor: pointer;
  color: var(--g-color-30);
  background: var(--g-color-90);
  white-space: nowrap;
}

.session-tab.active {
  background: var(--g-color-98);
  color: var(--g-color-0);
  font-weight: 600;
  box-shadow: inset 0 -2px 0 #2b7de9;
}

.tab-close {
  font-size: 13px;
  line-height: 1;
  opacity: 0.7;
}

.tab-close:hover {
  opacity: 1;
  color: #d9534f;
}

.terminal-controls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.profile-select {
  height: 21px;
  font-size: 11px;
  padding: 0 4px;
  border-radius: 3px;
  border: 1px solid var(--g-color-80);
  background: var(--g-color-98);
  color: var(--g-color-10);
}

.term-btn {
  height: 21px;
  padding: 0 6px;
  font-size: 11px;
  border-radius: 3px;
  border: 1px solid var(--g-color-80);
  background: var(--g-color-96);
  color: var(--g-color-15);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.term-btn:hover {
  background: var(--g-color-86);
  color: var(--g-color-0);
}

.terminal-panes {
  flex: 1;
  min-height: 0;
  position: relative;
  padding: 4px 0 4px 4px;
  box-sizing: border-box;
}

.terminal-pane {
  width: 100%;
  height: 100%;
}
</style>
