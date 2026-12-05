import { useEffect, useState } from 'react'
import { useApp, useT, Page } from './store'
import { IBox, IGear, IHome, IInfo, IMax, IMin, IClose, IRestore, IUser, IUsers, ICloud, Logo } from './components/Icons'
import Home from './pages/Home'
import Instances from './pages/Instances'
import Accounts from './pages/Accounts'
import Friends from './pages/Friends'
import SettingsPage from './pages/Settings'
import LogsPage from './pages/Logs'
import Modals from './modals'
import LaunchOverlay from './modals/Launch'

function TitleBar(): React.JSX.Element {
  const [max, setMax] = useState(false)
  useEffect(() => window.hust.on('win:maximized', setMax), [])
  return (
    <div className="titlebar" onDoubleClick={() => window.hust.win.maximize()}>
      <div className="brand">
        <Logo size={18} />
        <span>Hust:Launcher</span>
      </div>
      <div className="ctrls">
        <button onClick={() => window.hust.win.minimize()}>
          <IMin size={14} />
        </button>
        <button onClick={() => window.hust.win.maximize()}>{max ? <IRestore size={14} /> : <IMax size={14} />}</button>
        <button className="x" onClick={() => window.hust.win.close()}>
          <IClose size={14} />
        </button>
      </div>
    </div>
  )
}

export default function App(): React.JSX.Element {
  const { ready, page, go, init, open, settings, toast } = useApp()
  const t = useT()
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    void init()
    const on = (): void => setOnline(true)
    const off = (): void => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [init])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const hasWallpaper = Boolean(settings.wallpaper)

  const nav: Array<{ id: Page; label: string; icon: React.JSX.Element }> = [
    { id: 'home', label: t('home'), icon: <IHome /> },
    { id: 'instances', label: t('instances'), icon: <IBox /> },
    { id: 'accounts', label: t('accounts'), icon: <IUser /> },
    { id: 'friends', label: t('friends'), icon: <IUsers /> },
    { id: 'logs', label: t('logs'), icon: <ICloud /> },
    { id: 'settings', label: t('settings'), icon: <IGear /> }
  ]

  return (
    <div className={`window app-page-${page} ${hasWallpaper ? 'has-wallpaper' : ''}`} style={hasWallpaper ? { '--wallpaper': `url(${settings.wallpaper})`, '--wallpaper-darkness': `${settings.wallpaperDarkness / 100}` } as React.CSSProperties : undefined}>
      {hasWallpaper && <div className="wallpaper-layer" aria-hidden="true" />}
      <TitleBar />
      {ready && (
        <div className="shell">
          <div className="sidebar">
            {nav.map((n) => (
              <button key={n.id} className={`nav ${page === n.id ? 'active' : ''}`} onClick={() => go(n.id)}>
                {n.icon}
                {n.label}
              </button>
            ))}
            <button className="nav" onClick={() => open({ type: 'about' })}>
              <IInfo />
              {t('about')}
            </button>
            <div className="status">
              <span className={`dot ${online ? '' : 'off'}`} />
              {online ? t('online') : t('offlineStatus')}
            </div>
          </div>
          <div className="content">
            <div className="page-transition" key={page}>
              {page === 'home' && <Home />}
              {page === 'instances' && <Instances />}
              {page === 'accounts' && <Accounts />}
              {page === 'friends' && <Friends />}
              {page === 'logs' && <LogsPage />}
              {page === 'settings' && <SettingsPage />}
            </div>
          </div>
        </div>
      )}
      <Modals />
      <LaunchOverlay />
      {toast && <div className={`toast ${toast.kind === 'err' ? 'err' : ''}`}>{toast.text}</div>}
    </div>
  )
}
