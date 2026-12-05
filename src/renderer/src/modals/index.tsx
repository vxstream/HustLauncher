import { useEffect, useState } from 'react'
import { api } from '../api'
import { Logo } from '../components/Icons'
import { Modal, Field } from '../components/ui'
import { useApp, useT } from '../store'
import { AddAccountModal, SkinModal } from './Account'
import { CreateInstanceModal, DeleteInstanceModal, ExportInstanceModal, ImportInstanceModal, InstanceSettingsModal } from './Instance'

function AboutModal(): React.JSX.Element {
  const { closeModal } = useApp()
  const t = useT()
  const [v, setV] = useState('')
  useEffect(() => {
    void api.info().then((i) => setV(i.version))
  }, [])
  return (
    <Modal title={t('about')} width={440} onClose={closeModal}>
      <div className="modal-body" style={{ textAlign: 'center', padding: 28 }}>
        <Logo size={72} />
        <h2 style={{ margin: '12px 0 4px' }}>Hust:Launcher</h2>
        <div className="muted">{t('version')}: {v}</div>
        <div className="muted" style={{ margin: '14px 0' }}>{t('aboutText')}</div>
        <div className="muted" style={{ fontSize: 11 }}>{t('copyright')}</div>
      </div>
    </Modal>
  )
}

function WallpaperModal(): React.JSX.Element {
  const { closeModal, saveSettings, settings } = useApp()
  const t = useT()
  const [preview, setPreview] = useState<string | null>(null)

  const pick = async (): Promise<void> => {
    const f = await api.pickFile([{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }])
    if (!f) return
    try {
      const dataUrl = await api.readFileAsDataUrl(f)
      setPreview(dataUrl)
    } catch (e) {
      console.error(e)
    }
  }

  const apply = async (): Promise<void> => {
    if (preview) await saveSettings({ wallpaper: preview })
    else await saveSettings({ wallpaper: '' })
    closeModal()
  }

  const remove = async (): Promise<void> => {
    await saveSettings({ wallpaper: '' })
    closeModal()
  }

  return (
    <Modal title={t('wallpaper')} width={520} onClose={closeModal}
      foot={<>
        <button className="btn" onClick={closeModal}>{t('cancel')}</button>
        {settings.wallpaper && <button className="btn danger" onClick={remove}>{t('removeWallpaper')}</button>}
        <button className="btn primary" onClick={apply}>{t('apply')}</button>
      </>}
    >
      <div className="modal-body" style={{ textAlign: 'center' }}>
        <div style={{ width: '100%', aspectRatio: '16/9', borderRadius: 10, background: preview || settings.wallpaper ? `url(${preview || settings.wallpaper})` : 'var(--card)', backgroundSize: 'cover', backgroundPosition: 'center', marginBottom: 16, border: '1px solid var(--line)' }} />
        <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
          <button className="btn primary" onClick={pick}>{t('chooseWallpaper')}</button>
        </div>
      </div>
    </Modal>
  )
}

function BannerModal(): React.JSX.Element {
  const { closeModal, saveSettings, settings } = useApp()
  const t = useT()
  const [preview, setPreview] = useState<string | null>(null)

  const pick = async (): Promise<void> => {
    const f = await api.pickFile([{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }])
    if (!f) return
    try {
      const dataUrl = await api.readFileAsDataUrl(f)
      setPreview(dataUrl)
    } catch (e) {
      console.error(e)
    }
  }

  const apply = async (): Promise<void> => {
    if (preview) await saveSettings({ banner: preview })
    else await saveSettings({ banner: '' })
    closeModal()
  }

  const remove = async (): Promise<void> => {
    await saveSettings({ banner: '' })
    closeModal()
  }

  return (
    <Modal title={t('banner')} width={520} onClose={closeModal}
      foot={<>
        <button className="btn" onClick={closeModal}>{t('cancel')}</button>
        {settings.banner && <button className="btn danger" onClick={remove}>{t('removeBanner')}</button>}
        <button className="btn primary" onClick={apply}>{t('apply')}</button>
      </>}
    >
      <div className="modal-body" style={{ textAlign: 'center' }}>
        <div style={{ width: '100%', aspectRatio: '21/4', borderRadius: 10, background: preview || settings.banner ? `url(${preview || settings.banner})` : 'var(--card)', backgroundSize: 'cover', backgroundPosition: 'center', marginBottom: 16, border: '1px solid var(--line)' }} />
        <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
          <button className="btn primary" onClick={pick}>{t('chooseBanner')}</button>
        </div>
      </div>
    </Modal>
  )
}

function UpdateModal({ info }: { info: any }): React.JSX.Element {
  const { closeModal } = useApp()
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  useEffect(() => window.hust.on('updater:progress', (p: { downloaded: number; total: number }) => {
    if (p.total) setProgress(Math.round(p.downloaded / p.total * 100))
  }), [])
  const install = async (): Promise<void> => {
    setBusy(true)
    try { await window.hust.invoke('updater:install', info) } catch { setBusy(false) }
  }
  return (
    <Modal title={t('updateAvailable')} width={520} onClose={closeModal}
      foot={<>
        <button className="btn" onClick={closeModal}>{t('later')}</button>
        <button className="btn primary" disabled={busy} onClick={() => void install()}>{busy ? `${t('loading')} ${progress}%` : t('updateNow')}</button>
      </>}
    >
      <div className="modal-body">
        <div className="muted" style={{ marginBottom: 12 }}>{t('newVersion')}: {info.version}</div>
        <div className="pre" style={{ whiteSpace: 'pre-wrap', maxHeight: 300, overflow: 'auto' }}>{info.notes}</div>
      </div>
    </Modal>
  )
}

export default function Modals(): React.JSX.Element | null {
  const modal = useApp((s) => s.modal)
  if (!modal) return null
  switch (modal.type) {
    case 'addAccount': return <AddAccountModal />
    case 'skin': return <SkinModal accountId={modal.accountId} />
    case 'createInstance': return <CreateInstanceModal />
    case 'instanceSettings': return <InstanceSettingsModal id={modal.id} tab={modal.tab} />
    case 'deleteInstance': return <DeleteInstanceModal id={modal.id} />
    case 'exportInstance': return <ExportInstanceModal id={modal.id} />
    case 'importInstance': return <ImportInstanceModal />
    case 'about': return <AboutModal />
    case 'update': return <UpdateModal info={modal.info} />
    case 'wallpaper': return <WallpaperModal />
    case 'banner': return <BannerModal />
    default: return null
  }
}
