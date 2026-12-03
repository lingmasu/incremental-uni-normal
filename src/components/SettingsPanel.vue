<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { Decimals } from '../config'

const props = defineProps<{
  autoSaveEnabled: boolean
  decimals: Decimals
  lastSavedAt: number | null
  message: string | null
  loadError: string | null
  persistentStorage: boolean
}>()

const emit = defineEmits<{
  (event: 'close'): void
  (event: 'toggle-auto-save', enabled: boolean): void
  (event: 'set-decimals', decimals: Decimals): void
  (event: 'save'): void
  (event: 'export'): void
  (event: 'import', text: string): void
  (event: 'backup-original'): void
  (event: 'confirm-overwrite'): void
  (event: 'hard-reset'): void
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const resetArmed = ref(false)
const cancelResetButton = ref<HTMLButtonElement | null>(null)

const lastSavedText = computed(() => {
  if (props.lastSavedAt === null) return '尚未保存到本地'
  return new Date(props.lastSavedAt).toLocaleString()
})

function onToggle(event: Event): void {
  emit('toggle-auto-save', (event.target as HTMLInputElement).checked)
}

function onDecimalsChange(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value)
  if (value === 2 || value === 3 || value === 4) emit('set-decimals', value)
}

function openFilePicker(): void {
  fileInput.value?.click()
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  emit('import', await file.text())
}

async function armReset(): Promise<void> {
  resetArmed.value = true
  await nextTick()
  cancelResetButton.value?.focus()
}

function cancelReset(): void {
  resetArmed.value = false
}

function confirmReset(): void {
  resetArmed.value = false
  emit('hard-reset')
}
</script>

<template>
  <div class="settings-overlay" role="dialog" aria-modal="true" aria-label="设置">
    <section class="settings-panel">
      <header class="settings-head">
        <div>
          <h2>设置</h2>
          <p class="muted">打开设置不会暂停结算。</p>
        </div>
        <button type="button" class="close-button" aria-label="关闭设置" @click="emit('close')">×</button>
      </header>

      <section class="settings-section">
        <h3>显示与自动保存</h3>
        <label class="setting-row">
          <span>自动保存（每 10 秒）</span>
          <input type="checkbox" :checked="autoSaveEnabled" @change="onToggle" />
        </label>
        <label class="setting-row">
          <span>小数位数</span>
          <select :value="decimals" @change="onDecimalsChange">
            <option :value="2">2 位</option>
            <option :value="3">3 位</option>
            <option :value="4">4 位</option>
          </select>
        </label>
        <p class="hint muted">
          {{ autoSaveEnabled ? '自动保存开启中。' : '自动保存已关闭：刷新或关闭页面不会写入进度。' }}
        </p>
      </section>

      <section class="settings-section">
        <h3>存档</h3>
        <div class="button-row">
          <button type="button" class="button" :disabled="loadError !== null" @click="emit('save')">
            手动保存
          </button>
          <button type="button" class="button" @click="emit('export')">导出存档</button>
          <button type="button" class="button" @click="openFilePicker">导入存档</button>
          <input
            ref="fileInput"
            class="file-input"
            type="file"
            accept="application/json,.json"
            @change="onFileChange"
          />
        </div>
        <p class="hint muted">上次保存：{{ lastSavedText }}</p>
        <p v-if="!persistentStorage" class="warn-text">
          当前浏览器禁止本地存储：进度无法持久化，关闭或刷新页面后会丢失。
        </p>
        <p v-if="message" class="ok-text">{{ message }}</p>

        <template v-if="loadError">
          <p class="warn-text">{{ loadError }}</p>
          <p class="hint muted">
            原存档仍保留在本地。请先备份，或确认用当前进度覆盖它；确认前不会执行任何保存。
          </p>
          <div class="button-row">
            <button type="button" class="button" @click="emit('backup-original')">备份原存档</button>
            <button type="button" class="button button-warn" @click="emit('confirm-overwrite')">
              覆盖原存档并继续
            </button>
          </div>
        </template>
      </section>

      <section class="settings-section danger-section">
        <h3>硬重置</h3>
        <p class="hint muted">
          清空全部进度并回到 0A，同时恢复默认设置（自动保存开启、2 位小数）。建议先导出存档。
        </p>
        <button v-if="!resetArmed" type="button" class="button button-warn" @click="armReset">
          硬重置…
        </button>
        <div v-else class="reset-confirm" role="alert">
          <p>确定要清空全部进度吗？此操作不可撤销。</p>
          <div class="button-row">
            <button ref="cancelResetButton" type="button" class="button" @click="cancelReset">
              取消
            </button>
            <button type="button" class="button button-danger" @click="confirmReset">
              确认重置
            </button>
          </div>
        </div>
      </section>
    </section>
  </div>
</template>

<style scoped>
.settings-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(2, 5, 12, 0.72);
  backdrop-filter: blur(4px);
}

.settings-panel {
  width: min(560px, 100%);
  max-height: min(88vh, 860px);
  overflow-y: auto;
  padding: 1.1rem 1.2rem 1.3rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: #0c1220;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
}

.settings-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--border);
}

.settings-head h2 {
  margin: 0;
  font-size: 1.2rem;
}

.settings-head p {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
}

.close-button {
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--muted);
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
}

.close-button:hover {
  color: var(--text);
  border-color: rgba(110, 168, 255, 0.45);
}

.settings-section {
  padding-top: 0.9rem;
}

.settings-section + .settings-section {
  margin-top: 0.9rem;
  border-top: 1px solid var(--border);
}

.settings-section h3 {
  margin: 0 0 0.55rem;
  font-size: 0.95rem;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.35rem 0;
  font-size: 0.88rem;
}

.setting-row input[type='checkbox'] {
  width: 1rem;
  height: 1rem;
  accent-color: var(--accent);
}

.setting-row select {
  padding: 0.3rem 0.5rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(110, 168, 255, 0.08);
  color: var(--text);
  font: inherit;
  font-size: 0.82rem;
}

.button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.45rem;
}

.button {
  padding: 0.48rem 0.85rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(110, 168, 255, 0.12);
  color: var(--text);
  font-size: 0.82rem;
  cursor: pointer;
}

.button:hover:not(:disabled) {
  border-color: rgba(110, 168, 255, 0.45);
  background: rgba(110, 168, 255, 0.2);
}

.button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.button-warn {
  border-color: rgba(255, 207, 107, 0.45);
  background: rgba(255, 207, 107, 0.12);
  color: var(--warn);
}

.button-danger {
  border-color: rgba(255, 120, 120, 0.55);
  background: rgba(255, 90, 90, 0.16);
  color: #ff9d9d;
}

.file-input {
  display: none;
}

.hint {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
}

.warn-text {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  color: var(--warn);
}

.ok-text {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  color: var(--ok);
}

.danger-section {
  padding-bottom: 0.2rem;
}

.reset-confirm {
  margin-top: 0.55rem;
  padding: 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(255, 120, 120, 0.4);
  background: rgba(255, 90, 90, 0.08);
}

.reset-confirm p {
  margin: 0;
  font-size: 0.82rem;
  color: #ffb3b3;
}
</style>
