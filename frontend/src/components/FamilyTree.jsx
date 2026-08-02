import { useNavigate } from 'react-router-dom'
import { RUN_STATUS } from '../constants/constants'

function StatusBadge({ status }) {
  const colors = {
    [RUN_STATUS.COMPLETED]: 'green',
    [RUN_STATUS.RUNNING]: 'blue',
    [RUN_STATUS.FAILED]: 'red',
    [RUN_STATUS.PENDING]: 'gray',
    [RUN_STATUS.ARCHIVED]: 'gray',
  }
  return (
    <span style={{ color: colors[status] || 'black', fontWeight: 'bold' }}>
      {status}
    </span>
  )
}

function FamilyTree({ lineage }) {
  const navigate = useNavigate()

  if (!lineage || lineage.length === 0) {
    return <p>No lineage data available.</p>
  }

  return (
    <div>
      {lineage.map((node, index) => (
        <div key={node.id}>
          <div
            onClick={() => navigate(`/runs/${node.id}`)}
            style={{
              cursor: 'pointer',
              border: '1px solid #ccc',
              borderRadius: '6px',
              padding: '10px 14px',
              display: 'inline-block',
              marginLeft: `${index * 32}px`,
              backgroundColor: '#f9f9f9',
            }}
          >
            <strong>{node.name}</strong>{' '}
            <StatusBadge status={node.status} />
            {' · accuracy: '}
            {node.accuracy}
          </div>

          {index < lineage.length - 1 && (
            <div style={{ marginLeft: `${index * 32 + 16}px`, color: '#999' }}>
              ↓
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default FamilyTree