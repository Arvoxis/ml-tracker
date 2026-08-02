import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mockProjects } from '../mocks/mockProjects'
import Modal from '../components/Modal'

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString()
}

function Dashboard() {
  const [projects] = useState(mockProjects) // later: replace with real API data
  const [expandedProjectId, setExpandedProjectId] = useState(null)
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

  const toggleExpand = (projectId) => {
    setExpandedProjectId(expandedProjectId === projectId ? null : projectId)
  }

  const handleCreateProject = (e) => {
    e.preventDefault()
    // later: call real API here, e.g. api.post('/projects', {...})
    console.log('Creating project:', {
      name: newProjectName,
      description: newProjectDescription,
      domain: newProjectDomain,
    })
    setIsProjectModalOpen(false)
    setNewProjectName('')
    setNewProjectDescription('')
    setNewProjectDomain('')
  }

  const handleCreateExperiment = (e) => {
    e.preventDefault()
    // later: call real API here, e.g. api.post(`/projects/${experimentModalProjectId}/experiments`, {...})
    console.log('Creating experiment in project', experimentModalProjectId, {
      name: newExperimentName,
      goal_metric: newExperimentGoalMetric,
    })
    setIsExperimentModalOpen(false)
    setNewExperimentName('')
    setNewExperimentGoalMetric('accuracy')
  }

  if (projects.length === 0) {
    return (
      <div>
        <h1>Dashboard</h1>
        <p>No projects yet — create one to get started.</p>
        <button onClick={() => setIsProjectModalOpen(true)}>+ Create Project</button>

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
      </div>
    )
  }

  return (
    <div>
      <h1>Dashboard</h1>
      <button onClick={() => setIsProjectModalOpen(true)}>+ Create Project</button>

      {projects.map((project) => (
        <div
          key={project.id}
          style={{ border: '1px solid #ccc', margin: '12px 0', padding: '12px' }}
        >
          <div
            onClick={() => toggleExpand(project.id)}
            style={{ cursor: 'pointer' }}
          >
            <h2>{project.name}</h2>
            <p>{project.description}</p>
            <small>Domain: {project.domain}</small>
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
              {project.experiments.length === 0 ? (
                <p>No experiments yet in this project.</p>
              ) : (
                project.experiments.map((exp) => (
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
                    <small>
                      {exp.run_count} runs · last run {formatDate(exp.last_run_at)}
                    </small>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ))}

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