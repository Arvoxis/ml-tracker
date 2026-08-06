import { useState, useEffect } from 'react'
import { getProjects } from '../services/projects'
import { getExperiments } from '../services/experiments'

// Cascading Project -> Experiment selector. Pages scoped to one experiment use
// this (the backend has no "list all experiments" endpoint). Hands the chosen
// experiment {id, name} back via onChange.
function ExperimentPicker({ onChange }) {
  const [projects, setProjects] = useState([])
  const [experiments, setExperiments] = useState([])
  const [projectId, setProjectId] = useState('')
  const [experimentId, setExperimentId] = useState('')

  useEffect(() => {
    getProjects().then(setProjects).catch(() => setProjects([]))
  }, [])

  const handleProject = async (id) => {
    setProjectId(id); setExperimentId(''); setExperiments([]); onChange(null)
    if (!id) return
    try {
      setExperiments(await getExperiments(id))
    } catch { setExperiments([]) }
  }

  const handleExperiment = (id) => {
    setExperimentId(id)
    const exp = experiments.find((e) => e.id === id)
    onChange(id ? { id, name: exp?.name } : null)
  }

  return (
    <div className="card mb">
      <div className="row wrap" style={{ gap: 16, alignItems: 'flex-end' }}>
        <div className="grow" style={{ minWidth: 200 }}>
          <label className="label">Project</label>
          <select value={projectId} onChange={(e) => handleProject(e.target.value)}>
            <option value="">Select a project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="grow" style={{ minWidth: 200 }}>
          <label className="label">Experiment</label>
          <select value={experimentId} onChange={(e) => handleExperiment(e.target.value)} disabled={!projectId}>
            <option value="">Select an experiment</option>
            {experiments.map((exp) => <option key={exp.id} value={exp.id}>{exp.name}</option>)}
          </select>
        </div>
      </div>
    </div>
  )
}

export default ExperimentPicker
