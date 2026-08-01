import { useState } from 'react'
import { mockNLSearchResponse } from '../mocks/mockNLSearch'

const EXAMPLE_QUERIES = [
  'Show all runs where accuracy was above 90%',
  'Which run had the lowest loss last week?',
  'Show failed runs from the spam classifier project',
]

function NLSearch() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [sql, setSql] = useState(null)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)

  const runSearch = async (searchText) => {
    setLoading(true)
    setError(null)
    setSql(null)
    setResults(null)

    // later: const response = await api.post('/nl-search', { query: searchText })
    await new Promise((resolve) => setTimeout(resolve, 1000)) // simulate network delay
    const response = mockNLSearchResponse(searchText)

    setLoading(false)

    if (response.error) {
      setError(response.error)
      return
    }

    setSql(response.generated_sql)
    setResults(response.results)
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

      {results && results.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <h4>Results</h4>
          <table border="1" cellPadding="8">
            <thead>
              <tr>
                {Object.keys(results[0]).map((key) => (
                  <th key={key}>{key}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((row, i) => (
                <tr key={i}>
                  {Object.values(row).map((val, j) => (
                    <td key={j}>{String(val)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default NLSearch