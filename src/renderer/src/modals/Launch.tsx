import { api } from '../api'
import { BlockIcon, IWarn } from '../components/Icons'
import { Progress } from '../components/ui'
import { useApp, useT } from '../store'
import type { Key } from '../i18n'

export default function LaunchOverlay(): React.JSX.Element | null {
  const { launchView, launches, instances, setLaunchView } = useApp()
  const t = useT()
  if (!launchView) return null
  const l = launches[launchView]
  const inst = instances.find((i) => i.id === launchView)
  if (!l) return null

  const close = (): void => setLaunchView(null)
  const key = `stage_${l.stage}` as Key
  const label = l.stage === 'exited' ? t('close') : t(key)

  // hide once the game window is up
  if (!l.error && l.stage === 'running') {
    queueMicrotask(close)
    return null
  }
  if (!l.active && !l.error && l.stage === 'exited') {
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
            <button className="btn" style={{ marginTop: 14 }} onClick={close}>{t('close')}</button>
          </>
        ) : (
          <>
            <BlockIcon type={inst?.type || 'vanilla'} size={64} />
            <h3 style={{ margin: '14px 0 6px' }}>{t('launching')}</h3>
            <div className="muted" style={{ marginBottom: 16 }}>{t('launchWait')}</div>
            <div className="launch-status">
              <Progress done={l.done} total={l.total} />
              <div className="muted" style={{ marginTop: 8, fontSize: 12 }}>
                {label}
                {l.total ? ` · ${l.done ?? 0}/${l.total}` : ''}
              </div>
            </div>
            <button
              className="btn"
              style={{ marginTop: 18 }}
              onClick={() => {
                void api.game.cancel(launchView)
                close()
              }}
            >
              {t('cancel')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
