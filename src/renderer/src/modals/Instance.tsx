import { useEffect, useMemo, useState } from 'react'
import { api, ContentKind, InstalledEntry, LoaderType, McVersion, ProjectDetails, SearchHit } from '../api'
import { errText, useApp, useT } from '../store'
import { Field, Modal, Switch } from '../components/ui'
import { BlockIcon, LoaderIcon, INSTANCE_ICONS, ICheck, IDownload, IEdit, IFolder, IGear, IImage, IPuzzle, ISearch, ITrash, IRefresh, IUpload, IWarn } from '../components/Icons'
import type { Key } from '../i18n'

const LOADERS: Array<[LoaderType, string]> = [
  ['vanilla', 'Vanilla'],
  ['fabric', 'Fabric'],
  ['forge', 'Forge'],
  ['neoforge', 'NeoForge'],
  ['quilt', 'Quilt']
]

export function CreateInstanceModal(): React.JSX.Element {
  const { closeModal, refresh, say } = useApp()
  const t = useT()
  const [type, setType] = useState<LoaderType>('vanilla')
  const [name, setName] = useState('')
  const [versions, setVersions] = useState<McVersion[]>([])
  const [snap, setSnap] = useState(false)
  const [mc, setMc] = useState('')
  const [loaders, setLoaders] = useState<string[]>([])
  const [lv, setLv] = useState('')
  const [dir, setDir] = useState('')
  const [icon, setIcon] = useState('grass_block')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.mc.versions().then(setVersions).catch((e) => setErr(errText(e, t)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const shown = useMemo(() => versions.filter((v) => v.type === 'release' || (snap && v.type === 'snapshot')), [versions, snap])
  useEffect(() => {
    if (shown.length && !shown.find((v) => v.id === mc)) setMc(shown[0].id)
  }, [shown, mc])

  useEffect(() => {
    setLoaders([])
    setLv('')
    if (type === 'vanilla' || !mc) return
    let dead = false
    api.mc
      .loaderVersions(type, mc)
      .then((l) => {
        if (dead) return
        setLoaders(l)
        setLv(l[0] || '')
      })
      .catch(() => !dead && setLoaders([]))
    return () => {
      dead = true
    }
  }, [type, mc])

  const noLoader = type !== 'vanilla' && !lv

  const create = async (): Promise<void> => {
    setBusy(true)
    try {
      await api.inst.create({ name, type, mcVersion: mc, loaderVersion: lv, dir: dir || undefined, icon })
      await refresh()
      closeModal()
      say('✓')
    } catch (e) {
      setErr(errText(e, t))
    }
    setBusy(false)
  }

  return (
    <Modal
      title={t('createInstance')}
      width={680}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('cancel')}</button>
          <button className="btn primary" disabled={busy || !mc || noLoader} onClick={() => void create()}>{t('create')}</button>
        </>
      }
    >
      <div className="sidetabs" style={{ minHeight: 360 }}>
        <div className="tabs">
          <div className="muted" style={{ padding: '4px 10px', fontSize: 11.5 }}>{t('instanceType')}</div>
          {LOADERS.map(([k, label]) => (
            <button key={k} className={type === k ? 'active' : ''} onClick={() => setType(k)}>
               <LoaderIcon type={k} size={20} />
              {label}
            </button>
          ))}
        </div>
        <div className="pane">
          <Field label={t('instanceName')}>
            <input className="input" placeholder={`My ${type === 'vanilla' ? 'Vanilla' : type}`} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('mcVersion')}>
            <select className="select" value={mc} onChange={(e) => setMc(e.target.value)}>
              {shown.map((v) => <option key={v.id} value={v.id}>{v.id}</option>)}
            </select>
          </Field>
          <div className="row" style={{ marginBottom: 14, justifyContent: 'space-between' }}>
            <span className="muted">{t('showSnapshots')}</span>
            <Switch on={snap} onChange={setSnap} />
          </div>
          {type !== 'vanilla' && (
            <Field label={t('loaderVersion')}>
              <select className="select" value={lv} onChange={(e) => setLv(e.target.value)}>
                {loaders.length === 0 && <option value="">—</option>}
                {loaders.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
          )}
          <Field label={t('folderPath')}>
            <div className="row">
              <input className="input" value={dir} onChange={(e) => setDir(e.target.value)} />
              <button className="btn icon" onClick={async () => { const d = await api.pickFolder(); if (d) setDir(d) }}>
                <IFolder size={16} />
              </button>
            </div>
          </Field>
          <Field label="Иконка сборки">
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {INSTANCE_ICONS.map((k) => <button type="button" key={k} className={`icon-choice ${icon === k ? 'active' : ''}`} title={k} onClick={() => setIcon(k)}><BlockIcon type={k} size={30} /></button>)}
            </div>
          </Field>
          {err && <div className="err">{err}</div>}
        </div>
      </div>
    </Modal>
  )
}

const KIND_TABS: Array<[ContentKind, Key, React.JSX.Element]> = [
  ['mod', 'mods', <IPuzzle size={16} />],
  ['resourcepack', 'resourcepacks', <IImage size={16} />],
  ['shader', 'shaders', <IImage size={16} />],
  ['datapack', 'datapacks', <IPuzzle size={16} />]
]

function ContentPane({ id, kind, mc, loader }: { id: string; kind: ContentKind; mc: string; loader: string }): React.JSX.Element {
  const t = useT()
  const { say } = useApp()
  const [mode, setMode] = useState<'installed' | 'browse'>('installed')
  const [items, setItems] = useState<InstalledEntry[]>([])
  const [updates, setUpdates] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [versions, setVersions] = useState<Record<string, any[]>>({})
  const [selectedVersion, setSelectedVersion] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<SearchHit | null>(null)
  const [details, setDetails] = useState<ProjectDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)

  const load = async (): Promise<void> => {
    setItems(await api.content.list(id, kind))
  }
  useEffect(() => {
    setMode('installed')
    setUpdates([])
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind])

  useEffect(() => {
    if (mode !== 'browse') return
    setLoading(true)
    const h = setTimeout(() => {
      api.content
        .search(kind, q, mc, loader)
        .then(setHits)
        .catch((e) => say(errText(e, t), 'err'))
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, q, kind])

  useEffect(() => {
    if (!selected) {
      setDetails(null)
      return
    }
    setDetailsLoading(true)
    void api.content.project(selected.id).then(setDetails).catch((e) => say(errText(e, t), 'err')).finally(() => setDetailsLoading(false))
  }, [selected?.id])

  const run = async (key: string, fn: () => Promise<unknown>): Promise<void> => {
    setBusy(key)
    try {
      await fn()
    } catch (e) {
      say(errText(e, t), 'err')
    }
    setBusy(null)
  }

  const installedIds = new Set(items.map((i) => i.title))

  const loadVersions = async (h: SearchHit): Promise<void> => {
    if (versions[h.id]) return
    try {
      const list = await api.content.versions(h.id, kind, mc, loader)
      setVersions((v) => ({ ...v, [h.id]: list }))
      if (list[0]) setSelectedVersion((v) => ({ ...v, [h.id]: list[0].id }))
    } catch (e) {
      say(errText(e, t), 'err')
    }
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <button className={`btn ${mode === 'installed' ? 'primary' : ''}`} onClick={() => setMode('installed')}>{t('installed')}</button>
        <button className={`btn ${mode === 'browse' ? 'primary' : ''}`} onClick={() => setMode('browse')}>{t('browse')}</button>
        <span className="grow" />
        <button className="btn icon" title={t('openFolder')} onClick={() => void api.inst.openDir(id)}><IFolder size={16} /></button>
        {mode === 'installed' && (
          <>
            <button
              className="btn"
              disabled={busy === 'chk'}
              onClick={() => run('chk', async () => {
                const u = await api.content.updates(id, kind)
                setUpdates(u)
                if (!u.length) say(t('noUpdates'))
              })}
            >
              <IRefresh size={15} />
              {t('checkUpdates')}
            </button>
            {updates.length > 0 && (
              <button className="btn primary" disabled={busy === 'upd'} onClick={() => run('upd', async () => {
                const n = await api.content.updateAll(id, kind)
                setUpdates([])
                await load()
                say(`${t('updated')}: ${n}`)
              })}>
                <IDownload size={15} />
                {t('updateAll')} ({updates.length})
              </button>
            )}
          </>
        )}
      </div>

      {mode === 'installed' ? (
        items.length === 0 ? (
          <div className="muted">{t('noItems')}</div>
        ) : (
          items.map((m) => (
            <div key={m.file} className={`mrow ${m.enabled ? '' : 'dis'}`}>
              <button className={`check ${m.enabled ? 'on' : ''}`} onClick={() => run(m.file, async () => { await api.content.toggle(id, kind, m.file, !m.enabled); await load() })}>
                {m.enabled && <ICheck size={13} />}
              </button>
              {m.icon ? <img className="icon" src={m.icon} /> : <div className="icon" />}
              <div className="grow nm">
                <div>{m.title || m.name}</div>
                {m.title && <div className="muted" style={{ fontSize: 11 }}>{m.name}</div>}
              </div>
              {updates.includes(m.sha1) && <span className="tag">{t('update')}</span>}
              <span className="muted">{m.version}</span>
              <button className="btn ghost icon" onClick={() => run(m.file, async () => { await api.content.remove(id, kind, m.file); await load() })}>
                <ITrash size={15} />
              </button>
            </div>
          ))
        )
      ) : (
        <div className="content-browser">
          <div className="content-results">
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <ISearch size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} />
              <input className="input" style={{ paddingLeft: 32 }} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {loading && <div className="muted">{t('loading')}</div>}
            {hits.map((h) => (
              <button key={h.id} className={`mrow result-row ${selected?.id === h.id ? 'selected' : ''}`} onClick={() => { setSelected(h); void loadVersions(h) }}>
                {h.icon ? <img className="icon" src={h.icon} /> : <div className="icon" />}
                <div className="grow" style={{ textAlign: 'left', minWidth: 0 }}>
                  <div>{h.title}</div>
                  <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.description}</div>
                </div>
              </button>
            ))}
          </div>
          <div className="project-details">
            {!selected && <div className="muted detail-empty">{t('chooseProject')}</div>}
            {selected && detailsLoading && <div className="muted detail-empty">{t('loading')}</div>}
            {selected && details && <>
              <div className="project-title">
                {details.icon ? <img className="project-icon" src={details.icon} /> : <div className="project-icon" />}
                <div className="grow"><h3>{details.title}</h3><div className="muted">{t('by')} {details.author} · {details.downloads.toLocaleString()}</div></div>
              </div>
              <p className="project-description">{details.description}</p>
              <div className="project-body">{details.body.replace(/[#*_`]/g, '').slice(0, 1800)}</div>
              {details.gallery.length > 0 && <div className="project-gallery">{details.gallery.slice(0, 3).map((g) => <img key={g.url} src={g.url} title={g.title} />)}</div>}
              <div className="project-install">
                <select className="select" value={selectedVersion[selected.id] || ''} onChange={(e) => setSelectedVersion((v) => ({ ...v, [selected.id]: e.target.value }))}>
                  {(versions[selected.id] || []).map((v) => <option key={v.id} value={v.id}>{v.version_number} · {t(`versionType_${v.version_type}` as Key)}</option>)}
                </select>
                <button className="btn primary" disabled={busy === selected.id || installedIds.has(selected.title) || !selectedVersion[selected.id]} onClick={() => run(selected.id, async () => { await api.content.install(id, kind, selected.id, selectedVersion[selected.id]); await load(); say(`✓ ${selected.title}`) })}>
                  {installedIds.has(selected.title) ? <ICheck size={15} /> : <IDownload size={15} />}{installedIds.has(selected.title) ? t('installed') : t('install')}
                </button>
              </div>
              <div className="project-links">{details.source_url && <button onClick={() => void api.open(details.source_url!)}>Source</button>}{details.wiki_url && <button onClick={() => void api.open(details.wiki_url!)}>Wiki</button>}{details.issues_url && <button onClick={() => void api.open(details.issues_url!)}>Issues</button>}</div>
            </>}
          </div>
        </div>
      )}
    </div>
  )
}

export function InstanceSettingsModal({ id, tab: initial }: { id: string; tab?: string }): React.JSX.Element {
  const { instances, closeModal, refresh, say } = useApp()
  const t = useT()
  const inst = instances.find((i) => i.id === id)
  const [tab, setTab] = useState(initial || 'general')
  const [name, setName] = useState(inst?.name || '')
  const [mem, setMem] = useState(String(inst?.memoryMb || ''))
  const [java, setJava] = useState(inst?.javaPath || '')
  const [jvm, setJvm] = useState(inst?.jvmArgs || '')
  const [noUpd, setNoUpd] = useState(inst?.disableUpdates || false)
  const [icon, setIcon] = useState(inst?.icon || 'grass_block')
  if (!inst) return <></>

  const save = async (): Promise<void> => {
    await api.inst.update(id, { name: name.trim() || inst.name, memoryMb: Number(mem) || null, javaPath: java, jvmArgs: jvm, disableUpdates: noUpd, icon })
    await refresh()
    closeModal()
  }

  const tabs: Array<[string, string, React.JSX.Element]> = [
    ['general', t('general'), <IGear size={16} />],
    ...KIND_TABS.map(([k, key, ic]) => [k, t(key), ic] as [string, string, React.JSX.Element]),
    ['java', t('java'), <IEdit size={16} />]
  ]
  const kind = KIND_TABS.find(([k]) => k === tab)?.[0]

  return (
    <Modal
      title={`${t('instanceSettings')}: ${inst.name}`}
      width={820}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('close')}</button>
          {!kind && <button className="btn primary" onClick={() => void save()}>{t('save')}</button>}
        </>
      }
    >
      <div className="sidetabs" style={{ height: 480 }}>
        <div className="tabs">
          {tabs.map(([k, label, ic]) => (
            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{ic}{label}</button>
          ))}
        </div>
        <div className="pane">
          {kind && <ContentPane id={id} kind={kind} mc={inst.mcVersion} loader={inst.type} />}
          {tab === 'general' && (
            <>
              <div className="row" style={{ marginBottom: 16 }}>
                <BlockIcon type={inst.icon} size={48} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{inst.mcVersion}</div>
                  <div className="muted">{inst.type}{inst.loaderVersion ? ` ${inst.loaderVersion}` : ''}</div>
                </div>
              </div>
              <Field label={t('instanceName')}><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Иконка сборки">
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {INSTANCE_ICONS.map((k) => <button type="button" key={k} className={`icon-choice ${icon === k ? 'active' : ''}`} title={k} onClick={() => setIcon(k)}><BlockIcon type={k} size={30} /></button>)}
                </div>
              </Field>
              <Field label={t('folder')}>
                <div className="row">
                  <input className="input" readOnly value={inst.dir} />
                  <button className="btn icon" onClick={() => void api.inst.openDir(id)}><IFolder size={16} /></button>
                </div>
              </Field>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span>{t('disableUpdates')}</span>
                <Switch on={noUpd} onChange={setNoUpd} />
              </div>
            </>
          )}
          {tab === 'java' && (
            <>
              <Field label={t('memory')}><input className="input" type="number" min={512} step={256} placeholder="auto" value={mem} onChange={(e) => setMem(e.target.value)} /></Field>
              <Field label={t('javaPath')}><input className="input" value={java} onChange={(e) => setJava(e.target.value)} /></Field>
              <Field label={t('jvmArgs')}><input className="input" placeholder="-XX:+UseG1GC" value={jvm} onChange={(e) => setJvm(e.target.value)} /></Field>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function DeleteInstanceModal({ id }: { id: string }): React.JSX.Element {
  const { instances, closeModal, refresh } = useApp()
  const t = useT()
  const inst = instances.find((i) => i.id === id)
  const [files, setFiles] = useState(true)
  if (!inst) return <></>
  return (
    <Modal
      title={t('deleteInstance')}
      width={460}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('cancel')}</button>
          <button className="btn danger" onClick={async () => { await api.inst.remove(id, files); await refresh(); closeModal() }}>{t('delete')}</button>
        </>
      }
    >
      <div className="modal-body row" style={{ alignItems: 'flex-start', gap: 16 }}>
        <IWarn size={44} style={{ color: 'var(--danger)', flex: 'none' }} />
        <div>
          <div>{t('deleteQuestion')} «{inst.name}»?</div>
          <div className="muted" style={{ margin: '6px 0 14px' }}>{t('cantUndo')}</div>
          <div className="row">
            <Switch on={files} onChange={setFiles} />
            <span>{t('deleteFiles')}</span>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function ExportInstanceModal({ id }: { id: string }): React.JSX.Element {
  const { instances, closeModal, say } = useApp()
  const t = useT()
  const inst = instances.find((i) => i.id === id)
  const [dir, setDir] = useState('')
  const [busy, setBusy] = useState(false)
  if (!inst) return <></>
  return (
    <Modal
      title={t('exportInstance')}
      width={500}
      icon={<IUpload size={18} />}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('cancel')}</button>
          <button className="btn primary" disabled={!dir || busy} onClick={async () => {
            setBusy(true)
            try {
              const out = await api.inst.export(id, dir)
              say(`${t('exported')} ${out}`)
              closeModal()
            } catch (e) {
              say(errText(e, t), 'err')
              setBusy(false)
            }
          }}>{t('export')}</button>
        </>
      }
    >
      <div className="modal-body">
        <div className="muted" style={{ marginBottom: 12 }}>{t('exportHint')} «{inst.name}».</div>
        <div className="row">
          <input className="input" value={dir} onChange={(e) => setDir(e.target.value)} />
          <button className="btn icon" onClick={async () => { const d = await api.pickFolder(); if (d) setDir(d) }}><IFolder size={16} /></button>
        </div>
      </div>
    </Modal>
  )
}

export function ImportInstanceModal(): React.JSX.Element {
  const { closeModal, refresh, say } = useApp()
  const t = useT()
  const [file, setFile] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal
      title={t('importInstance')}
      width={460}
      icon={<IDownload size={18} />}
      onClose={closeModal}
      foot={
        <>
          <button className="btn" onClick={closeModal}>{t('cancel')}</button>
          <button className="btn primary" disabled={!file || busy} onClick={async () => {
            setBusy(true)
            try {
              await api.inst.import(file)
              await refresh()
              closeModal()
              say('✓')
            } catch (e) {
              say(errText(e, t), 'err')
              setBusy(false)
            }
          }}>{busy ? t('loading') : t('import')}</button>
        </>
      }
    >
      <div className="modal-body" style={{ textAlign: 'center' }}>
        <div className="muted" style={{ marginBottom: 14 }}>{t('importHint')}</div>
        <button className="btn" onClick={async () => {
          const f = await api.pickFile([{ name: 'Hust / Modrinth pack', extensions: ['hustpack', 'mrpack', 'zip'] }])
          if (f) setFile(f)
        }}>{t('chooseFile')}</button>
        {file && <div className="pre" style={{ marginTop: 12, textAlign: 'left' }}>{file}</div>}
      </div>
    </Modal>
  )
}
