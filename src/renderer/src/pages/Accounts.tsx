import { useEffect, useState } from 'react'
import { api } from '../api'
import { useApp, useT } from '../store'
import { Avatar, IImage, IPlus, ITrash } from '../components/Icons'

function SkinHead({ hash }: { hash?: string }): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!hash) return setSrc(null)
    void api.acc.skinData(hash).then(setSrc)
  }, [hash])
  const c = document.createElement('canvas')
  void c
  if (!src) return <div className="skinhead" />
  // crop the 8x8 face from the 64x64 skin using CSS background scaling
  return (
    <div
      className="skinhead"
      style={{ backgroundImage: `url(${src})`, backgroundSize: '320px 320px', backgroundPosition: '-40px -40px' }}
    />
  )
}

export default function Accounts(): React.JSX.Element {
  const { accounts, settings, saveSettings, open, refresh, say } = useApp()
  const t = useT()
  const typeLabel = { offline: t('pirateAccount'), elyby: t('elyAccount'), microsoft: t('licensedAccount') }

  return (
    <div>
      <div className="page-head">
        <h1>{t('accounts')}</h1>
        <button className="btn" onClick={() => open({ type: 'addAccount' })}>
          <IPlus size={15} />
          {t('addAccount')}
        </button>
      </div>
      <div className="list">
        {accounts.map((a) => (
          <div key={a.id} className={`item ${settings.selectedAccount === a.id ? 'active' : ''}`} style={{ cursor: 'pointer' }} onClick={() => void saveSettings({ selectedAccount: a.id })}>
            {a.type === 'offline' && a.skinHash ? <SkinHead hash={a.skinHash} /> : <Avatar type={a.type} size={40} />}
            <div className="grow">
              <div className="t">{typeLabel[a.type]}</div>
              <div className="s">{t('nickname')}: {a.username}</div>
            </div>
            {a.type === 'offline' && (
              <button
                className="btn icon"
                title={t('skin')}
                onClick={(e) => {
                  e.stopPropagation()
                  open({ type: 'skin', accountId: a.id })
                }}
              >
                <IImage size={16} />
              </button>
            )}
            <button
              className="btn icon"
              title={t('remove')}
              onClick={async (e) => {
                e.stopPropagation()
                await api.acc.remove(a.id)
                await refresh()
                say(t('remove'))
              }}
            >
              <ITrash size={16} />
            </button>
            <span className={`radio ${settings.selectedAccount === a.id ? 'on' : ''}`} />
          </div>
        ))}
        {accounts.length === 0 && <div className="muted">{t('noAccount')}</div>}
      </div>
    </div>
  )
}
