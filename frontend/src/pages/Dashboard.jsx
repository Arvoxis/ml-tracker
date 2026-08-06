import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import { getProjects, createProject } from '../services/projects'
import { getExperiments, createExperiment } from '../services/experiments'

function Dashboard() {
  // --- projects: loaded from the API on mount ---
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [expandedProjectId, setExpandedProjectId] = useState(null)
  // Experiments are a SEPARATE endpoint, fetched lazily when a project is
  // expanded. Kept in a map: { [projectId]: ExperimentOut[] }.
  const [experimentsByProject, setExperimentsByProject] = useState({})

  const navigate = useNavigate()

  // Create Project modal state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDescription, setNewProjectDescription] = useState('')
  const [newProjectDomain, setNewProjectDomain] = useState('')

  // Create Experiment modal state
  const [isExperimentModalOpen, setIsExperimentModalOpen] = useState(false)
  const [experimentModalProjectId, setExperimentModalProjectId] = useState(null)
  const [newExperimentName, setNewExperimentName] = useState('')
  const [newExperimentGoalMetric, setNewExperimentGoalMetric] = useState('accuracy')

  // Load the project list once, when the page mounts.
  const loadProjects = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getProjects()
      setProjects(data)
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
    // Collapsing — just close it.
    if (expandedProjectId === projectId) {
      setExpandedProjectId(null)
      return
    }
    setExpandedProjectId(projectId)
    // Fetch this project's experiments the first time it's opened.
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
      await createProject({
        name: newProjectName,
        description: newProjectDescription,
        domain: newProjectDomain,
      })
      setIsProjectModalOpen(false)
      setNewProjectName('')
      setNewProjectDescription('')
      setNewProjectDomain('')
      loadProjects() // refresh so the new project shows up
    } catch (err) {
      setError(err.message || 'Failed to create project')
    }
  }

  const handleCreateExperiment = async (e) => {
    e.preventDefault()
    const projectId = experimentModalProjectId
    try {
      const created = await createExperiment({
        project_id: projectId,
        name: newExperimentName,
        goal_metric: newExperimentGoalMetric,
      })
      // Insert into the already-loaded experiment list for that project.
      setExperimentsByProject((prev) => ({
        ...prev,
        [projectId]: [...(prev[projectId] || []), created],
      }))
      setIsExperimentModalOpen(false)
      setNewExperimentName('')
      setNewExperimentGoalMetric('accuracy')
    } catch (err) {
      setError(err.message || 'Failed to create experiment')
    }
  }

  if (loading) return <p>Loading projects…</p>

  return (
    <div>
      <h1>Dashboard</h1>
      <button onClick={() => setIsProjectModalOpen(true)}>+ Create Project</button>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {projects.length === 0 && !error && (
        <p>No projects yet — create one to get started.</p>
      )}

      {projects.map((project) => {
        const experiments = experimentsByProject[project.id]
        return (
          <div
            key={project.id}
            style={{ border: '1px solid #ccc', margin: '12px 0', padding: '12px' }}
          >
            <div onClick={() => toggleExpand(project.id)} style={{ cursor: 'pointer' }}>
              <h2>{project.name}</h2>
              <p>{project.description}</p>
              <small>
                Domain: {project.domain || '—'} · {project.experiment_count} experiments
              </small>
            </div>

            {expandedProjectId === project.id && (
              <div style={{ marginTop: '12px', paddingLeft: '16px' }}>
                <button
                  onClick={() => {
                    setExperimentModalProjectId(project.id)
                    setIsExperimentModalOpen(true)
                  }}
                >
                  + Create Experiment
                </button>

                {experiments === undefined ? (
                  <p>Loading experiments…</p>
                ) : experiments.length === 0 ? (
                  <p>No experiments yet in this project.</p>
                ) : (
                  experiments.map((exp) => (
                    <div
                      key={exp.id}
                      onClick={() => navigate(`/experiments/${exp.id}/runs`)}
                      style={{
                        cursor: 'pointer',
                        border: '1px solid #eee',
                        padding: '8px',
                        margin: '8px 0',
                      }}
                    >
                      <strong>{exp.name}</strong> — goal: {exp.goal_metric}
                      <br />
                      <small>{exp.run_count} runs</small>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )
      })}

      <Modal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        title="Create Project"
      >
        <form onSubmit={handleCreateProject}>
          <div>
            <label>Name</label>
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              required
            />
          </div>
          <div>
            <label>Description</label>
            <input
              type="text"
              value={newProjectDescription}
              onChange={(e) => setNewProjectDescription(e.target.value)}
            />
          </div>
          <div>
            <label>Domain</label>
            <input
              type="text"
              value={newProjectDomain}
              onChange={(e) => setNewProjectDomain(e.target.value)}
              placeholder="e.g. NLP, Computer Vision"
            />
          </div>
          <button type="submit">Create</button>
        </form>
      </Modal>

      <Modal
        isOpen={isExperimentModalOpen}
        onClose={() => setIsExperimentModalOpen(false)}
        title="Create Experiment"
      >
        <form onSubmit={handleCreateExperiment}>
          <div>
            <label>Name</label>
            <input
              type="text"
              value={newExperimentName}
              onChange={(e) => setNewExperimentName(e.target.value)}
              required
            />
          </div>
          <div>
            <label>Goal Metric</label>
            <select
              value={newExperimentGoalMetric}
              onChange={(e) => setNewExperimentGoalMetric(e.target.value)}
            >
              <option value="accuracy">Accuracy</option>
              <option value="f1_score">F1 Score</option>
              <option value="loss">Loss</option>
            </select>
          </div>
          <button type="submit">Create</button>
        </form>
      </Modal>
    </div>
  )
}

export default Dashboard
