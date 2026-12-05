import { useState } from 'react'
import { useApp, useT } from '../store'
import { BlockIcon, IChevron, ILink, IPlay, IImage, IEdit } from '../components/Icons'
import { ago } from '../components/ui'

export default function Home(): React.JSX.Element {
  const { instances, settings, accounts, play, stop, go, open, saveSettings } = useApp()
  const t = useT()
  const [pop, setPop] = useState(false)
  const sorted = [...instances].sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
  const current = instances.find((i) => i.id === settings.selectedInstance) || sorted[0]
  const selectedAcc = accounts.find((a) => a.id === settings.selectedAccount)

  const onPlay = (): void => {
    if (!current) return open({ type: 'createInstance' })
    void play(current.id)
  }

  const username = selectedAcc?.username || t('nick')

  // Wallpaper/banner styles
  const bannerStyle = settings.banner ? { backgroundImage: `url(${settings.banner})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}

  return (
    <div>
      <div className="hero" style={{ marginTop: 6 }}>
        {settings.banner && <div className="hero-banner" style={bannerStyle} />}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1>{settings.showUsernameInHero ? t('hello').replace('{username}', username) : t('hello').replace('{username}', '')}</h1>
            <div className="sub">{t('readyAdventure')}</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn icon ghost" title={t('wallpaper')} onClick={() => open({ type: 'wallpaper' })}>
              <IImage size={18} />
            </button>
            <button className="btn icon ghost" title={t('banner')} onClick={() => open({ type: 'banner' })}>
              <IEdit size={18} />
            </button>
            <button className="btn icon" title={t('friends')} onClick={() => go('friends')}>
              <ILink />
            </button>
          </div>
        </div>
        <div className="actions" style={{ position: 'relative' }}>
          <div className="split">
            <button className={`btn ${current?.running ? 'danger' : 'primary'} big`} onClick={() => current?.running ? void stop(current.id) : onPlay()}>
              <IPlay size={16} />
              {current?.running ? t('stop') : current ? t('play') : t('createFirst')}
            </button>
            {current && (
              <button className="btn primary big" onClick={() => setPop(!pop)}>
                <IChevron />
              </button>
            )}
          </div>
          {current && <span className="muted">{current.name} · {current.mcVersion}</span>}
          {pop && (
            <div className="pop">
              {instances.map((i) => (
                <button
                  key={i.id}
                  className={i.id === current?.id ? 'sel' : ''}
                  onClick={() => {
                    void saveSettings({ selectedInstance: i.id })
                    setPop(false)
                  }}
                >
                  <BlockIcon type={i.icon} size={24} />
                  {i.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="section-title">
        <span>{t('recent')}</span>
        <span className="link" onClick={() => go('instances')}>
          {t('allInstances')} →
        </span>
      </div>
      {sorted.length === 0 ? (
        <div className="muted">{t('noInstances')}</div>
      ) : (
        <div className="cards">
          {sorted.slice(0, 6).map((i) => (
            <div key={i.id} className="card" onClick={() => void play(i.id)}>
              <BlockIcon type={i.icon} />
              <div className="grow">
                <div className="t">{i.name}</div>
                <div className="s">{ago(i.lastPlayed, t('neverPlayed'), settings.language)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
