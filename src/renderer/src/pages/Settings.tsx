import { useState } from 'react'
import { useApp, useT } from '../store'
import { Field, Switch } from '../components/ui'

export default function SettingsPage(): React.JSX.Element {
  const { settings, saveSettings, open, say } = useApp()
  const t = useT()
  const [s, setS] = useState(settings)
  const set = (p: Partial<typeof s>): void => {
    setS({ ...s, ...p })
    void saveSettings(p)
  }
  const commit = (p: Partial<typeof s>): void => void saveSettings(p)

  return (
    <div style={{ maxWidth: 640 }}>
      <div className="page-head">
        <h1>{t('settings')}</h1>
      </div>

      <div className="section-title">
        <span>{t('mainSettings')}</span>
      </div>
      <div className="row" style={{ gap: 16 }}>
        <div className="grow">
          <Field label={t('language')}>
            <select className="select" value={s.language} onChange={(e) => set({ language: e.target.value as 'ru' | 'en' })}>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </Field>
        </div>
        <div className="grow">
          <Field label={t('theme')}>
            <select className="select" value={s.theme} onChange={(e) => set({ theme: e.target.value as 'dark' | 'light' | 'amoled' })}>
              <option value="dark">{t('dark')}</option>
              <option value="light">{t('light')}</option>
              <option value="amoled">{t('amoled')}</option>
            </select>
          </Field>
        </div>
      </div>
      {(
        [
          ['autostart', 'autostart'],
          ['checkUpdates', 'checkUpdatesSetting'],
          ['closeOnLaunch', 'closeOnLaunch'],
          ['showUsernameInHero', 'showUsernameInHero']
        ] as const
      ).map(([k, label]) => (
        <div key={k} className="row" style={{ justifyContent: 'space-between', margin: '8px 0 14px' }}>
          <span>{t(label)}</span>
          <Switch on={s[k]} onChange={(v) => set({ [k]: v })} />
        </div>
      ))}

      <div className="section-title">
        <span>{t('downloads')}</span>
      </div>
      <div className="row" style={{ gap: 16 }}>
        <div className="grow">
          <Field label={t('defaultMemory')}>
            <input className="input" type="number" min={512} step={256} value={s.maxMemoryMb} onChange={(e) => setS({ ...s, maxMemoryMb: Number(e.target.value) })} onBlur={() => commit({ maxMemoryMb: Math.max(512, s.maxMemoryMb || 4096) })} />
          </Field>
        </div>
        <div className="grow">
          <Field label={t('threads')}>
            <input className="input" type="number" min={1} max={32} value={s.downloadThreads} onChange={(e) => setS({ ...s, downloadThreads: Number(e.target.value) })} onBlur={() => commit({ downloadThreads: Math.min(32, Math.max(1, s.downloadThreads || 12)) })} />
          </Field>
        </div>
      </div>
      <Field label={t('defaultJava')}>
        <input className="input" value={s.javaPath} onChange={(e) => setS({ ...s, javaPath: e.target.value })} onBlur={() => commit({ javaPath: s.javaPath })} />
      </Field>

      <div className="section-title">
        <span>Оформление</span>
      </div>
      <Field label="Затемнение обоев на внутренних страницах">
        <div className="row">
          <input style={{ flex: 1 }} type="range" min={0} max={90} value={s.wallpaperDarkness} onChange={(e) => set({ wallpaperDarkness: Number(e.target.value) })} />
          <span className="muted" style={{ width: 42, textAlign: 'right' }}>{s.wallpaperDarkness}%</span>
        </div>
      </Field>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div>
          <Field label={t('wallpaper')}>
            <div style={{ aspectRatio: '16/9', borderRadius: 8, background: s.wallpaper ? `url(${s.wallpaper})` : 'var(--card)', backgroundSize: 'cover', backgroundPosition: 'center', border: '1px solid var(--line)' }} />
          </Field>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <button className="btn primary" onClick={() => open({ type: 'wallpaper' })}>{t('chooseWallpaper')}</button>
            {s.wallpaper && <button className="btn danger" onClick={() => commit({ wallpaper: '' })}>{t('removeWallpaper')}</button>}
          </div>
        </div>
        <div>
          <Field label={t('banner')}>
            <div style={{ aspectRatio: '21/4', borderRadius: 8, background: s.banner ? `url(${s.banner})` : 'var(--card)', backgroundSize: 'cover', backgroundPosition: 'center', border: '1px solid var(--line)' }} />
          </Field>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <button className="btn primary" onClick={() => open({ type: 'banner' })}>{t('chooseBanner')}</button>
            {s.banner && <button className="btn danger" onClick={() => commit({ banner: '' })}>{t('removeBanner')}</button>}
          </div>
        </div>
      </div>

      <div className="section-title">
        <span>{t('experiments')}</span>
      </div>
      <Field label={t('relayUrl')}>
        <input className="input" placeholder="https://hust-signal.omnidsaf.workers.dev" value={s.relayUrl} onChange={(e) => setS({ ...s, relayUrl: e.target.value })} onBlur={() => commit({ relayUrl: s.relayUrl.trim() })} />
      </Field>

      <div className="section-title">
        <span>Обновления</span>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', margin: '8px 0 14px' }}>
        <span>{t('checkUpdatesSetting')}</span>
        <Switch on={s.checkUpdates} onChange={(v) => set({ checkUpdates: v })} />
      </div>
      <button className="btn primary" onClick={async () => {
        const info = await window.hust.invoke('updater:check', false)
        if (!info) say(t('noUpdates'))
      }}>
        {t('updateNow')}
      </button>

      <div className="section-title" style={{ marginTop: 24 }}>
        <span>Опасная зона</span>
      </div>
      <button className="btn danger" onClick={() => void saveSettings({})}>
        Сбросить все настройки
      </button>
    </div>
  )
}
