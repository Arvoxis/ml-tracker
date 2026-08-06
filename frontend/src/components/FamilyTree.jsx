import { useNavigate } from 'react-router-dom'
import { StatusBadge } from './StatusBadge'

function FamilyTree({ lineage }) {
  const navigate = useNavigate()

  if (!lineage || lineage.length === 0) {
    return <p className="muted" style={{ fontSize: 13.5 }}>No lineage data available.</p>
  }

  return (
    <div>
      {lineage.map((node, index) => (
        <div key={node.id} style={{ marginLeft: `${index * 28}px` }}>
          <div
            className="card card-hover card-click"
            onClick={() => navigate(`/runs/${node.id}`)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '10px 14px' }}
          >
            <span className="mono faint" style={{ fontSize: 11 }}>gen {index + 1}</span>
            <strong style={{ fontSize: 14 }}>{node.name}</strong>
            <StatusBadge status={node.status} />
          </div>
          {index < lineage.length - 1 && (
            <div style={{ marginLeft: 20, color: 'var(--text-faint)', fontFamily: 'monospace', lineHeight: 1.2, padding: '2px 0' }}>│<br />▼</div>
          )}
        </div>
      ))}
    </div>
  )
}

export default FamilyTree
