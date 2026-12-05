import { ReactNode, useEffect } from 'react'
import { IClose, Logo } from './Icons'

export function Modal({ title, width = 520, onClose, children, foot, icon }: { title: string; width?: number; onClose: () => void; children: ReactNode; foot?: ReactNode; icon?: ReactNode }): React.JSX.Element {
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width }}>
        <div className="modal-head">
          {icon ?? <Logo size={20} />}
          <span>{title}</span>
          <button className="x" onClick={onClose}>
            <IClose size={16} />
          </button>
        </div>
        {children}
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  )
}

export function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }): React.JSX.Element {
  return <button type="button" className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
}

export function Field({ label, children }: { label: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  )
}

export function Progress({ done, total }: { done?: number; total?: number }): React.JSX.Element {
  const known = total != null && total > 0
  return (
    <div className={`progress ${known ? '' : 'indet'}`}>
      <i style={{ width: known ? `${Math.min(100, ((done || 0) / total!) * 100)}%` : '35%' }} />
    </div>
  )
}

export function ago(ts: number | null, never: string, lang: string): string {
  if (!ts) return never
  const m = Math.floor((Date.now() - ts) / 60000)
  const ru = lang === 'ru'
  if (m < 1) return ru ? 'только что' : 'just now'
  if (m < 60) return ru ? `${m} мин. назад` : `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return ru ? `${h} ч. назад` : `${h} h ago`
  const d = Math.floor(h / 24)
  return ru ? `${d} дн. назад` : `${d} d ago`
}
