import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import { getProjects, createProject } from '../services/projects'
import { getExperiments, createExperiment } from '../services/experiments'

function Dashboard() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [expandedProjectId, setExpandedProjectId] = useState(null)
  const [experimentsByProject, setExperimentsByProject] = useState({})

  const navigate = useNavigate()

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDescription, setNewProjectDescription] = useState('')
  const [newProjectDomain, setNewProjectDomain] = useState('')

  const [isExperimentModalOpen, setIsExperimentModalOpen] = useState(false)
  const [experimentModalProjectId, setExperimentModalProjectId] = useState(null)
  const [newExperimentName, setNewExperimentName] = useState('')
  const [newExperimentGoalMetric, setNewExperimentGoalMetric] = useState('accuracy')

  const loadProjects = async () => {
    setLoading(true)
    setError('')
    try {
      setProjects(await getProjects())
    } catch (err) {
      setError(err.message || 'Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProjects()
  }, [])

  const toggleExpand = async (projectId) => {
    if (expandedProjectId === projectId) {
      setExpandedProjectId(null)
      return
    }
    setExpandedProjectId(projectId)
    if (experimentsByProject[projectId] === undefined) {
      try {
        const exps = await getExperiments(projectId)
        setExperimentsByProject((prev) => ({ ...prev, [projectId]: exps }))
      } catch (err) {
        setExperimentsByProject((prev) => ({ ...prev, [projectId]: [] }))
        setError(err.message || 'Failed to load experiments')
      }
    }
  }

  const handleCreateProject = async (e) => {
    e.preventDefault()
    try {
      await createProject({ name: newProjectName, description: newProjectDescription, domain: newProjectDomain })
      setIsProjectModalOpen(false)
      setNewProjectName(''); setNewProjectDescription(''); setNewProjectDomain('')
      loadProjects()
    } catch (err) {
      setError(err.message || 'Failed to create project')
    }
  }

  const handleCreateExperiment = async (e) => {
    e.preventDefault()
    const projectId = experimentModalProjectId
    try {
      const created = await createExperiment({ project_id: projectId, name: newExperimentName, goal_metric: newExperimentGoalMetric })
      setExperimentsByProject((prev) => ({ ...prev, [projectId]: [...(prev[projectId] || []), created] }))
      setIsExperimentModalOpen(false)
      setNewExperimentName(''); setNewExperimentGoalMetric('accuracy')
    } catch (err) {
      setError(err.message || 'Failed to create experiment')
    }
  }

  return (
    <div className="page">
      <div className="page-head head-row">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Projects</h1>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setIsProjectModalOpen(true)}>+ New Project</button>
        </div>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {loading ? (
        <div className="grid grid-auto">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton sk-row" style={{ height: 132 }} />)}
        </div>
      ) : projects.length === 0 ? (
        <div className="card empty">
          <div className="empty-mark">◇</div>
          <h3>No projects yet</h3>
          <p className="muted">Create your first project to start tracking experiments.</p>
          <button className="btn btn-primary mt" onClick={() => setIsProjectModalOpen(true)}>+ New Project</button>
        </div>
      ) : (
        <div className="grid grid-auto">
          {projects.map((project) => {
            const experiments = experimentsByProject[project.id]
            const open = expandedProjectId === project.id
            return (
              <div key={project.id} className={`card card-hover reveal${open ? '' : ' card-click'}`} style={open ? { gridColumn: '1 / -1' } : undefined}>
                <div onClick={() => toggleExpand(project.id)} style={{ cursor: 'pointer' }}>
                  <div className="row-between">
                    <p className="eyebrow">{project.domain || 'general'}</p>
                    <span className="mono faint" style={{ fontSize: 12 }}>{open ? '▾' : '▸'}</span>
                  </div>
                  <h3 style={{ margin: '10px 0 6px' }}>{project.name}</h3>
                  <p className="muted" style={{ fontSize: 13.5, minHeight: 20 }}>{project.description || 'No description'}</p>
                  <div className="row mt" style={{ gap: 8 }}>
                    <span className="mono faint" style={{ fontSize: 12 }}>
                      {project.experiment_count} experiment{project.experiment_count === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {open && (
                  <div className="mt-lg">
                    <hr className="divider" />
                    <div className="row-between mb">
                      <p className="eyebrow">Experiments</p>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setExperimentModalProjectId(project.id); setIsExperimentModalOpen(true) }}>
                        + New Experiment
                      </button>
                    </div>

                    {experiments === undefined ? (
                      <div className="loading-line"><span className="spinner" /> Loading experiments…</div>
                    ) : experiments.length === 0 ? (
                      <p className="muted" style={{ fontSize: 13.5 }}>No experiments yet in this project.</p>
                    ) : (
                      <div className="grid grid-3">
                        {experiments.map((exp) => (
                          <div key={exp.id} className="card card-hover card-click" style={{ padding: 16 }} onClick={() => navigate(`/experiments/${exp.id}/runs`)}>
                            <h4 style={{ marginBottom: 6 }}>{exp.name}</h4>
                            <div className="row" style={{ gap: 8, fontSize: 12 }}>
                              <span className="mono faint">goal: {exp.goal_metric}</span>
                              <span className="faint">·</span>
                              <span className="mono faint">{exp.run_count} runs</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Create Project */}
      <Modal isOpen={isProjectModalOpen} onClose={() => setIsProjectModalOpen(false)} title="Create Project">
        <form onSubmit={handleCreateProject}>
          <div className="field">
            <label className="label">Name</label>
            <input type="text" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} placeholder="Spam Classifier" required />
          </div>
          <div className="field">
            <label className="label">Description</label>
            <input type="text" value={newProjectDescription} onChange={(e) => setNewProjectDescription(e.target.value)} placeholder="Optional" />
          </div>
          <div className="field">
            <label className="label">Domain</label>
            <input type="text" value={newProjectDomain} onChange={(e) => setNewProjectDomain(e.target.value)} placeholder="e.g. NLP, Computer Vision" />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}>Create Project</button>
        </form>
      </Modal>

      {/* Create Experiment */}
      <Modal isOpen={isExperimentModalOpen} onClose={() => setIsExperimentModalOpen(false)} title="Create Experiment">
        <form onSubmit={handleCreateExperiment}>
          <div className="field">
            <label className="label">Name</label>
            <input type="text" value={newExperimentName} onChange={(e) => setNewExperimentName(e.target.value)} placeholder="Learning rate sweep" required />
          </div>
          <div className="field">
            <label className="label">Goal Metric</label>
            <select value={newExperimentGoalMetric} onChange={(e) => setNewExperimentGoalMetric(e.target.value)}>
              <option value="accuracy">Accuracy</option>
              <option value="f1_score">F1 Score</option>
              <option value="loss">Loss</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}>Create Experiment</button>
        </form>
      </Modal>
    </div>
  )
}

export default Dashboard
