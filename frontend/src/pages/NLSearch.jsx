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
    setLoading(true)
    setError(null)
    setSql(null)
    setColumns([])
    setRows(null)
    setMeta(null)

    try {
      const res = await nlSearch(searchText)
      setSql(res.sql)
      setColumns(res.columns || [])
      setRows(res.rows || [])
      setMeta({ rowCount: res.row_count, ms: res.execution_ms, cacheHit: res.cache_hit })
    } catch (err) {
      // On UNSAFE_SQL the backend still returns the generated SQL so we can show it.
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

  const handleExampleClick = (example) => {
    setQuery(example)
    runSearch(example)
  }

  return (
    <div>
      <h1>Natural Language Search</h1>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a question about your runs..."
          style={{ width: '100%', padding: '10px', fontSize: '16px' }}
        />
        <button type="submit" style={{ marginTop: '8px' }}>Search</button>
      </form>

      <div style={{ marginTop: '12px' }}>
        {EXAMPLE_QUERIES.map((example) => (
          <span
            key={example}
            onClick={() => handleExampleClick(example)}
            style={{
              display: 'inline-block',
              border: '1px solid #ccc',
              borderRadius: '16px',
              padding: '6px 12px',
              margin: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              backgroundColor: '#f5f5f5',
            }}
          >
            {example}
          </span>
        ))}
      </div>

      {loading && <p>Thinking...</p>}

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {sql && (
        <div style={{ marginTop: '16px' }}>
          <h4>Generated SQL</h4>
          <pre style={{ background: '#1e1e1e', color: '#d4d4d4', padding: '12px', borderRadius: '6px', overflowX: 'auto' }}>
            {sql}
          </pre>
        </div>
      )}

      {rows && (
        <div style={{ marginTop: '16px' }}>
          <h4>Results</h4>
          {meta && (
            <p>
              {meta.rowCount} row{meta.rowCount === 1 ? '' : 's'} · {meta.ms} ms
              {meta.cacheHit && ' · cached'}
            </p>
          )}
          {rows.length === 0 ? (
            <p>No matching rows.</p>
          ) : (
            <table border="1" cellPadding="8">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((val, j) => (
                      <td key={j}>{String(val)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}

export default NLSearch
