import { useEffect, useState } from 'react'
import { api } from '../api'
import { Modal, Field } from '../components/ui'
import { Avatar, IEye } from '../components/Icons'
import { errText, useApp, useT } from '../store'

type Kind = 'offline' | 'microsoft' | 'elyby'

export function AddAccountModal(): React.JSX.Element {
  const { closeModal, refresh, saveSettings, say } = useApp()
  const t = useT()
  const [kind, setKind] = useState<Kind>('offline')
  const [login, setLogin] = useState('')
  const [pass, setPass] = useState('')
  const [totp, setTotp] = useState('')
  const [needTotp, setNeedTotp] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ms, setMs] = useState<{ userCode: string; verificationUri: string } | null>(null)
  const [msOk, setMsOk] = useState(true)

  useEffect(() => {
    void api.acc.msAvailable().then(setMsOk)
    return window.hust.on('acc:msDone', async (r: any) => {
      if (r.ok) {
        await refresh()
        await saveSettings({ selectedAccount: r.account.id })
        closeModal()
      } else {
        setErr(errText(new Error(r.error), t))
        setMs(null)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = async (): Promise<void> => {
    setErr('')
    setBusy(true)
    try {
      let a
      if (kind === 'offline') a = await api.acc.addOffline(login)
      else if (kind === 'elyby') a = await api.acc.addEly(login, pass, needTotp ? totp : undefined)
      else {
        setMs(await api.acc.msStart())
        setBusy(false)
        return
      }
      await refresh()
      await saveSettings({ selectedAccount: a.id })
      closeModal()
      say('✓ ' + a.username)
    } catch (e: any) {
      if (e.message === 'ELY_2FA_REQUIRED') setNeedTotp(true)
      setErr(errText(e, t))
    }
    setBusy(false)
  }

  const tabs: Array<[Kind, string]> = [
    ['offline', t('pirate')],
    ['microsoft', t('licensed')],
    ['elyby', 'Ely.by']
  ]

  return (
    <Modal
      title={t('addAccount')}
      width={640}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('cancel')}</button>
          <button className="btn primary" disabled={busy || (kind === 'microsoft' && (!msOk || !!ms)) || (kind !== 'microsoft' && !login)} onClick={() => void submit()}>
            {kind === 'offline' ? t('create') : t('login')}
          </button>
        </>
      }
    >
      <div className="sidetabs" style={{ minHeight: 280 }}>
        <div className="tabs">
          {tabs.map(([k, label]) => (
            <button key={k} className={kind === k ? 'active' : ''} onClick={() => { setKind(k); setErr(''); setMs(null) }}>
              <Avatar type={k} size={22} />
              {label}
            </button>
          ))}
        </div>
        <div className="pane">
          {kind === 'offline' && (
            <>
              <h3 style={{ marginBottom: 6 }}>{t('pirateAccount')}</h3>
              <div className="muted" style={{ marginBottom: 16 }}>{t('pirateHint')}</div>
              <Field label={t('nick')}>
                <input className="input" autoFocus placeholder={t('enterLogin')} value={login} maxLength={16} onChange={(e) => setLogin(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submit()} />
              </Field>
            </>
          )}
          {kind === 'elyby' && (
            <>
              <h3 style={{ marginBottom: 6 }}>Ely.by</h3>
              <div className="muted" style={{ marginBottom: 16 }}>{t('elyHint')}</div>
              <Field label={t('nickname')}>
                <input className="input" autoFocus placeholder={t('enterLogin')} value={login} onChange={(e) => setLogin(e.target.value)} />
              </Field>
              <Field label={t('password')}>
                <div style={{ position: 'relative' }}>
                  <input className="input" type={show ? 'text' : 'password'} placeholder={t('enterPassword')} value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submit()} />
                  <button style={{ position: 'absolute', right: 10, top: 9, color: 'var(--muted)' }} onClick={() => setShow(!show)}>
                    <IEye size={16} />
                  </button>
                </div>
              </Field>
              {needTotp && (
                <Field label={t('elyTotp')}>
                  <input className="input" value={totp} maxLength={6} onChange={(e) => setTotp(e.target.value)} />
                </Field>
              )}
            </>
          )}
          {kind === 'microsoft' && (
            <>
              <h3 style={{ marginBottom: 6 }}>{t('licensedAccount')}</h3>
              {!msOk ? (
                <div className="muted">{t('msUnavailable')}</div>
              ) : ms ? (
                <>
                  <div className="muted" style={{ marginBottom: 12 }}>{t('msHint')}</div>
                  <div className="muted">{t('msCode')}</div>
                  <div className="code" style={{ margin: '6px 0 14px' }}>{ms.userCode}</div>
                  <button className="btn primary" onClick={() => void api.open(ms.verificationUri)}>{t('msOpen')}</button>
                  <div className="muted" style={{ marginTop: 12 }}>{t('msWaiting')}</div>
                </>
              ) : (
                <div className="muted">{t('msHint')}</div>
              )}
            </>
          )}
          {err && <div className="err">{err}</div>}
        </div>
      </div>
    </Modal>
  )
}

export function SkinModal({ accountId }: { accountId: string }): React.JSX.Element {
  const { closeModal, accounts, refresh, say } = useApp()
  const t = useT()
  const acc = accounts.find((a) => a.id === accountId)
  const [model, setModel] = useState<'default' | 'slim'>(acc?.skinModel || 'default')
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (acc?.skinHash) void api.acc.skinData(acc.skinHash).then(setPreview)
    else setPreview(null)
  }, [acc?.skinHash])

  if (!acc) return <></>

  const pick = async (): Promise<void> => {
    setErr('')
    const f = await api.pickFile([{ name: 'PNG', extensions: ['png'] }])
    if (!f) return
    try {
      await api.acc.setSkin(accountId, f, model)
      await refresh()
      say(t('skin') + ' ✓')
    } catch (e) {
      setErr(errText(e, t))
    }
  }

  return (
    <Modal title={`${t('skin')}: ${acc.username}`} width={460} onClose={closeModal} foot={<button className="btn" onClick={closeModal}>{t('close')}</button>}>
      <div className="modal-body">
        <div className="row" style={{ gap: 18, alignItems: 'flex-start' }}>
          <div
            style={{ width: 128, height: 128, borderRadius: 10, background: preview ? `url(${preview})` : 'var(--card)', backgroundSize: '1024px 1024px', backgroundPosition: '-128px -128px', imageRendering: 'pixelated', flex: 'none' }}
          />
          <div className="grow">
            <Field label={t('skin')}>
              <select className="select" value={model} onChange={(e) => setModel(e.target.value as 'default' | 'slim')}>
                <option value="default">{t('classic')}</option>
                <option value="slim">{t('slim')}</option>
              </select>
            </Field>
            <div className="row">
              <button className="btn primary" onClick={() => void pick()}>{t('chooseSkin')}</button>
              {acc.skinHash && (
                <button className="btn" onClick={async () => { await api.acc.clearSkin(accountId); await refresh() }}>{t('removeSkin')}</button>
              )}
            </div>
          </div>
        </div>
        <div className="muted" style={{ marginTop: 14 }}>{t('skinHint')}</div>
        {err && <div className="err">{err}</div>}
      </div>
    </Modal>
  )
}
