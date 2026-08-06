import { useState, useEffect } from 'react'
import { getProjects } from '../services/projects'
import { getExperiments } from '../services/experiments'

// A cascading Project -> Experiment selector. Several pages (Leaderboard,
// Comparison) are scoped to a single experiment, but the backend has no
// "list all experiments" endpoint — experiments live under a project. So we
// pick a project first, then an experiment, and hand the chosen experiment id
// (and its name) back to the parent via onChange.
function ExperimentPicker({ onChange }) {
  const [projects, setProjects] = useState([])
  const [experiments, setExperiments] = useState([])
  const [projectId, setProjectId] = useState('')
  const [experimentId, setExperimentId] = useState('')

  useEffect(() => {
    getProjects()
      .then(setProjects)
      .catch(() => setProjects([]))
  }, [])

  const handleProject = async (id) => {
    setProjectId(id)
    setExperimentId('')
    setExperiments([])
    onChange(null)
    if (!id) return
    try {
      setExperiments(await getExperiments(id))
    } catch {
      setExperiments([])
    }
  }

  const handleExperiment = (id) => {
    setExperimentId(id)
    const exp = experiments.find((e) => e.id === id)
    onChange(id ? { id, name: exp?.name } : null)
  }

  return (
    <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
      <select value={projectId} onChange={(e) => handleProject(e.target.value)}>
        <option value="">Select a project</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>

      <select
        value={experimentId}
        onChange={(e) => handleExperiment(e.target.value)}
        disabled={!projectId}
      >
        <option value="">Select an experiment</option>
        {experiments.map((exp) => (
          <option key={exp.id} value={exp.id}>{exp.name}</option>
        ))}
      </select>
    </div>
  )
}

export default ExperimentPicker
