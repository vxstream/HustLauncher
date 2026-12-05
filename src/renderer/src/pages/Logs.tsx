import { useEffect, useRef } from 'react'
import { useApp, useT } from '../store'

export default function LogsPage(): React.JSX.Element {
  const logs = useApp((s) => s.logs)
  const t = useT()
  const ref = useRef<HTMLPreElement>(null)
  useEffect(() => { ref.current?.scrollTo(0, ref.current.scrollHeight) }, [logs.length])
  return <div>
    <div className="page-head"><h1>{t('logs')}</h1><span className="muted">{logs.length}</span></div>
    <pre ref={ref} className="logs-view">{logs.length ? logs.join('\n') : t('noLogs')}</pre>
  </div>
}
