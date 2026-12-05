import { useMemo, useState } from 'react'
import { useApp, useT } from '../store'
import { BlockIcon, IDownload, IGear, IPlay, IPlus, ISearch, ITrash, IUpload, IFolder } from '../components/Icons'
import { LoaderType } from '../api'

const FILTERS: Array<LoaderType | 'all'> = ['all', 'vanilla', 'fabric', 'forge', 'neoforge', 'quilt']
const NAMES: Record<string, string> = { vanilla: 'Vanilla', fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' }

export default function Instances(): React.JSX.Element {
  const { instances, play, stop, open } = useApp()
  const t = useT()
  const [q, setQ] = useState('')
  const [f, setF] = useState<LoaderType | 'all'>('all')

  const list = useMemo(
    () => instances.filter((i) => (f === 'all' || i.type === f) && i.name.toLowerCase().includes(q.toLowerCase())),
    [instances, q, f]
  )

  return (
    <div>
      <div className="page-head">
        <h1>{t('instances')}</h1>
        <div className="row">
          <div style={{ position: 'relative' }}>
            <ISearch size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} />
            <input className="input" style={{ width: 220, paddingLeft: 32 }} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn" onClick={() => open({ type: 'importInstance' })}>
            <IDownload size={15} />
            {t('import')}
          </button>
          <button className="btn primary" onClick={() => open({ type: 'createInstance' })}>
            <IPlus size={15} />
            {t('create')}
          </button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 14, gap: 6, flexWrap: 'wrap' }}>
        {FILTERS.map((x) => (
          <button key={x} className={`btn ${f === x ? 'primary' : ''}`} style={{ height: 30 }} onClick={() => setF(x)}>
            {x === 'all' ? t('all') : NAMES[x]}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="muted">{t('noInstances')}</div>
      ) : (
        <div className="list">
          {list.map((i) => (
            <div className="item" key={i.id}>
              <BlockIcon type={i.type} size={44} />
              <div className="grow">
                <div className="t">{i.name}</div>
                <div className="s">
                  {NAMES[i.type]} · {i.mcVersion}
                  {i.loaderVersion ? ` · ${i.loaderVersion}` : ''}
                </div>
              </div>
              <button className={`btn ${i.running ? 'danger' : 'primary'}`} onClick={() => void (i.running ? stop(i.id) : play(i.id))}>
                <IPlay size={14} />
                {i.running ? t('stop') : t('play')}
              </button>
              <button className="btn icon" title={t('instanceSettings')} onClick={() => open({ type: 'instanceSettings', id: i.id })}>
                <IGear size={16} />
              </button>
              <button className="btn icon" title={t('openFolder')} onClick={() => void window.hust.invoke('inst:openDir', i.id)}>
                <IFolder size={16} />
              </button>
              <button className="btn icon" title={t('export')} onClick={() => open({ type: 'exportInstance', id: i.id })}>
                <IUpload size={16} />
              </button>
              <button className="btn icon" title={t('delete')} onClick={() => open({ type: 'deleteInstance', id: i.id })}>
                <ITrash size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
