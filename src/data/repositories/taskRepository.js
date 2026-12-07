import { api, extractApiError } from '../../services/api';

function mapBackendTask(raw) {
  return {
    id: String(raw.id),
    caseId: String(raw.case_id),
    title: raw.title,
    dueDate: raw.due_date || '',
    notes: raw.notes || '',
    completed: Boolean(raw.completed),
    createdAt: raw.created_at,
  };
}

export const taskRepository = {
  async listAllTasks() {
    try {
      const { data } = await api.get('/tasks');
      const rows = Array.isArray(data?.data) ? data.data : [];
      return rows.map(mapBackendTask);
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load follow-up tasks.'));
    }
  },

  async listByCase(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/tasks`);
      const rows = Array.isArray(data?.data) ? data.data : [];
      return rows.map(mapBackendTask);
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load case tasks.'));
    }
  },

  async addTask(caseId, payload) {
    try {
      const { data } = await api.post(`/cases/${caseId}/tasks`, {
        title: payload.title,
        due_date: payload.dueDate || null,
        notes: payload.notes || null,
      });
      return mapBackendTask(data?.data);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not save task.'));
    }
  },

  async updateTask(taskId, patch) {
    try {
      const body = {};
      if (patch.title !== undefined) body.title = patch.title;
      if (patch.dueDate !== undefined) body.due_date = patch.dueDate || null;
      if (patch.notes !== undefined) body.notes = patch.notes;
      if (patch.completed !== undefined) body.completed = Boolean(patch.completed);

      const { data } = await api.patch(`/tasks/${taskId}`, body);
      return mapBackendTask(data?.data);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not update task.'));
    }
  },

  async deleteTask(taskId) {
    try {
      await api.delete(`/tasks/${taskId}`);
      return true;
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not delete task.'));
    }
  },

  async deleteByCase() {
    // Cascade handled on backend when deleting a case
    return true;
  },

  clearAll() {
    // No-op
  },
};
