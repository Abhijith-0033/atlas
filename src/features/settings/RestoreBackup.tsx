import { useState, type ChangeEvent } from 'react'
import { applyBackup, localIndex } from '@/core/backup'
import { analyzeBackup, type Analysis } from '@/domain/backup/analyze'
import { ENTITIES } from '@/domain/entities'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { useToast } from '@/shared/ui/Toast'

const MAX_BYTES = 25 * 1024 * 1024

/** Reads a backup, shows exactly what would happen, and only adds missing records after confirmation. */
export function RestoreBackup() {
  const confirm = useConfirm()
  const toast = useToast()
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setAnalysis(null)
    setError(null)
    if (!file) return
    if (file.size > MAX_BYTES) return setError('That file is larger than 25 MB.')
    try {
      setAnalysis(analyzeBackup(JSON.parse(await file.text()), await localIndex()))
    } catch {
      setError('That file could not be read as a backup.')
    }
  }
  const restore = async () => {
    if (!analysis || !(await confirm({ intent: 'importBackup', entity: 'records', count: analysis.totalAdd }))) return
    setBusy(true)
    try {
      toast.push(`Restored ${await applyBackup(analysis)} records`)
      setAnalysis(null)
    } catch {
      setError('The restore failed and nothing was changed.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <label className="btn" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
        Restore from a backup file
        <input type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e)} />
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {analysis && (
        <div className="callout" role="status">
          {!analysis.ok ? (
            <strong>{analysis.problems[0]}</strong>
          ) : (
            <>
              <strong>
                {analysis.totalAdd === 0
                  ? 'Nothing to restore: everything in this file is already here.'
                  : `${analysis.totalAdd} records can be restored.`}
              </strong>
              <table className="diff">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>To add</th>
                    <th>Already here</th>
                    <th>Not valid</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.tables.map((t) => (
                    <tr key={t.key}>
                      <th scope="row">{ENTITIES[t.key]?.plural ?? t.key}</th>
                      <td>{t.add.length}</td>
                      <td>{t.present}</td>
                      <td>{t.invalid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {analysis.problems.map((p) => (
                <small key={p}>{p}</small>
              ))}
              <div className="bar" style={{ margin: 0 }}>
                <button className="btn primary" disabled={busy || analysis.totalAdd === 0} onClick={() => void restore()}>
                  Restore {analysis.totalAdd} records
                </button>
                <button className="btn" onClick={() => setAnalysis(null)}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
