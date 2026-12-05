import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { errText, useApp, useT } from '../store'
import { Field } from '../components/ui'

export default function Friends(): React.JSX.Element {
  const { room, instances, launches, settings, play, say, setRoom } = useApp()
  const t = useT()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const autoHosted = useRef<number | null>(null)
  const [instId, setInstId] = useState(settings.selectedInstance || instances[0]?.id || '')

  const lan = Object.values(launches).find((l) => l.lanPort)
  const fail = (e: unknown): void => say(errText(e, t), 'err')

  // Minecraft prints the LAN port after the player presses "Open to LAN".
  // Start the relay room automatically as soon as that port is detected, so
  // the host section changes immediately instead of requiring a second click.
  useEffect(() => {
    if (!lan?.lanPort || room || autoHosted.current === lan.lanPort) return
    autoHosted.current = lan.lanPort
    setBusy(true)
    void api.room.host(lan.lanPort).then(setRoom).catch(fail).finally(() => setBusy(false))
  }, [lan?.lanPort, room])

  const host = async (): Promise<void> => {
    const port = lan?.lanPort
    if (!port) return
    setBusy(true)
    try {
      const created = await api.room.host(port)
      setRoom(created)
      say('Комната для друзей создана')
    } catch (e) {
      fail(e)
    }
    setBusy(false)
  }

  const join = async (): Promise<void> => {
    setBusy(true)
    try {
      const joined = await api.room.join(code)
      setRoom(joined)
    } catch (e) {
      fail(e)
    }
    setBusy(false)
  }

  const copy = (s: string): void => {
    void navigator.clipboard.writeText(s)
    say(t('copied'))
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="page-head">
        <h1>{t('friendsTitle')}</h1>
      </div>
      <div className="muted" style={{ marginBottom: 18 }}>{t('friendsHint')}</div>

      {room?.role === 'host' && (
        <div className="item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <div className="muted">{t('roomCode')}</div>
          <div className="row">
            <span className="code">{room.code}</span>
            <button className="btn" onClick={() => copy(room.code)}>{t('copy')}</button>
          </div>
          <div className="muted">{t('peers')}: {room.peers}</div>
          <button className="btn danger" onClick={() => void api.room.leave()}>{t('leaveRoom')}</button>
        </div>
      )}

      {room?.role === 'guest' && room.localPort && (
        <div className="item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <div className="muted">{t('joinInfo')}</div>
          <div className="row">
            <span className="pre">127.0.0.1:{room.localPort}</span>
            <button className="btn" onClick={() => copy(`127.0.0.1:${room.localPort}`)}>{t('copy')}</button>
          </div>
          <div className="row">
            <select className="select" style={{ width: 220 }} value={instId} onChange={(e) => setInstId(e.target.value)}>
              {instances.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <button className="btn primary" disabled={!instId} onClick={() => void play(instId, `127.0.0.1:${room.localPort}`)}>
              {t('joinLaunch')}
            </button>
          </div>
          <button className="btn danger" onClick={() => void api.room.leave()}>{t('leaveRoom')}</button>
        </div>
      )}

      {!room && (
        <>
          <div className="section-title"><span>{t('hostWorld')}</span></div>
          <div className="item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            {lan?.lanPort ? (
              <>
                <div>{t('lanFound')} <b>{lan.lanPort}</b></div>
                <button className="btn primary" disabled={busy} onClick={() => void host()}>{busy ? t('loading') : t('shareWorld')}</button>
              </>
            ) : (
              <div className="muted">{t('waitLan')}</div>
            )}
          </div>

          <div className="section-title"><span>{t('joinWorld')}</span></div>
          <div className="item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <Field label={t('roomCode')}>
              <input className="input" placeholder={t('enterCode')} value={code} maxLength={12} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            </Field>
            <div className="row end">
              <button className="btn primary" disabled={busy || code.trim().length < 6} onClick={() => void join()}>{t('joinWorld')}</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
