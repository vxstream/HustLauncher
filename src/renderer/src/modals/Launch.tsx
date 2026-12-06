import { useEffect } from 'react'
import { api } from '../api'
import { BlockIcon, IWarn } from '../components/Icons'
import { Progress } from '../components/ui'
import { useApp, useT } from '../store'
import type { Key } from '../i18n'

export default function LaunchOverlay(): React.JSX.Element | null {
  const { launchView, launches, instances, setLaunchView } = useApp()
  const t = useT()
  const l = launchView ? launches[launchView] : undefined
  const inst = launchView ? instances.find((i) => i.id === launchView) : undefined

  const close = (): void => setLaunchView(null)

  // IPC events can arrive while the renderer is refreshing its instance list.
  // Ask the main process directly as a fallback, so a real Minecraft process
  // can never leave the launch dialog stuck on screen.
  useEffect(() => {
    if (!launchView || !l || l.error || l.stage === 'exited') return
    const check = async (): Promise<void> => {
      try {
        // A plain Java process is not enough to close this dialog. The main
        // process closes it only after Minecraft reports window/backend
        // initialization.
        if (await api.game.isRunning(launchView)) return
      } catch { /* the normal game:event path will report an error */ }
    }
    void check()
    const timer = window.setInterval(() => void check(), 1000)
    return () => window.clearInterval(timer)
  }, [launchView, l, setLaunchView])

  if (!launchView || !l) return null
  const key = `stage_${l.stage}` as Key
  const label = l.stage === 'exited' ? t('close') : t(key)

  if (!l.error && l.stage === 'running') {
    queueMicrotask(close)
    return null
  }

  return (
    <div className="overlay">
      <div className="modal launch-modal" style={{ width: 460, padding: 28, alignItems: 'center', textAlign: 'center' }}>
        {l.error ? (
          <>
            <IWarn size={52} style={{ color: 'var(--danger)' }} />
            <h3 style={{ margin: '14px 0 8px' }}>{t('launchError')}</h3>
            <div className="err" style={{ maxHeight: 160, overflow: 'auto', textAlign: 'left', width: '100%' }}>{l.error}</div>
            <div className="launch-log-console">
              {(l.logs || []).map((line, i) => <div key={`${i}-${line.slice(0, 12)}`}>{line}</div>)}
            </div>
            <button className="btn" style={{ marginTop: 14 }} onClick={close}>{t('close')}</button>
          </>
        ) : (
          <>
            <BlockIcon type={inst?.icon} size={64} />
            <h3 style={{ margin: '14px 0 6px' }}>{l.stage === 'running' || inst?.running ? t('gameRunning') : l.stage === 'exited' ? t('gameExited') : t('launching')}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>{l.stage === 'running' ? 'Minecraft запущен. Логи продолжают поступать ниже.' : t('launchWait')}</div>
            <div className="launch-status">
              <Progress done={l.done} total={l.total} />
              <div className="muted launch-message" style={{ marginTop: 8, fontSize: 12 }}>
                {label}
                {l.total ? ` · ${l.done ?? 0}/${l.total}` : ''}
              </div>
              <div className="launch-log-console">
                {(l.logs || []).map((line, i) => <div key={`${i}-${line.slice(0, 12)}`}>{line}</div>)}
              </div>
            </div>
              <button
              className="btn"
              style={{ marginTop: 18 }}
              onClick={() => {
                if (l.stage === 'running' || inst?.running) {
                  void api.game.stop(launchView)
                } else if (l.stage !== 'exited') {
                  void api.game.cancel(launchView)
                  close()
                } else close()
              }}
            >
              {l.stage === 'running' || inst?.running ? t('stop') : l.stage === 'exited' ? t('close') : t('cancel')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
