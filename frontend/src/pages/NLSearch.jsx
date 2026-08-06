import { useState } from 'react'
import { nlSearch } from '../services/nlSearch'

const EXAMPLE_QUERIES = [
  'Show all runs where accuracy was above 90%',
  'Which run had the lowest loss?',
  'Show failed runs',
]

function NLSearch() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [sql, setSql] = useState(null)
  const [columns, setColumns] = useState([])
  const [rows, setRows] = useState(null)
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(null)

  const runSearch = async (searchText) => {
    setLoading(true); setError(null); setSql(null); setColumns([]); setRows(null); setMeta(null)
    try {
      const res = await nlSearch(searchText)
      setSql(res.sql); setColumns(res.columns || []); setRows(res.rows || [])
      setMeta({ rowCount: res.row_count, ms: res.execution_ms, cacheHit: res.cache_hit })
    } catch (err) {
      if (err.sql) setSql(err.sql)
      setError(err.message || 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!query.trim()) return
    runSearch(query)
  }

  const handleExampleClick = (example) => { setQuery(example); runSearch(example) }

  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">Ask anything</p>
        <h1>Natural Language Search</h1>
        <p className="muted mt-sm">Ask in plain English — a local model writes safe, read-only SQL against your experiments.</p>
      </div>

      <div className="card reveal">
        <form onSubmit={handleSubmit}>
          <div className="row" style={{ gap: 10 }}>
            <input className="input-lg grow" type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Show all runs where accuracy was above 90%" />
            <button type="submit" className="btn btn-primary" style={{ padding: '14px 22px' }} disabled={loading}>
              {loading ? <span className="spinner" /> : 'Search'}
            </button>
          </div>
        </form>
        <div className="row wrap mt" style={{ gap: 8 }}>
          <span className="eyebrow" style={{ alignSelf: 'center' }}>Try</span>
          {EXAMPLE_QUERIES.map((example) => (
            <span key={example} className="chip" onClick={() => handleExampleClick(example)}>{example}</span>
          ))}
        </div>
      </div>

      {loading && <div className="loading-line mt-lg"><span className="spinner" /> Thinking — generating SQL…</div>}
      {error && <div className="banner banner-error mt-lg">{error}</div>}

      {sql && (
        <div className="mt-lg reveal">
          <p className="eyebrow mb">Generated SQL</p>
          <pre className="sql">{sql}</pre>
        </div>
      )}

      {rows && (
        <div className="mt-lg reveal">
          <div className="row-between mb">
            <p className="eyebrow">Results</p>
            {meta && (
              <span className="mono faint" style={{ fontSize: 12 }}>
                {meta.rowCount} row{meta.rowCount === 1 ? '' : 's'} · {meta.ms}ms{meta.cacheHit ? ' · cached' : ''}
              </span>
            )}
          </div>
          {rows.length === 0 ? (
            <div className="card empty" style={{ padding: 40 }}><p className="muted">No matching rows.</p></div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead><tr>{columns.map((col) => <th key={col}>{col}</th>)}</tr></thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i}>{row.map((val, j) => <td key={j} className="num">{String(val)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default NLSearch
