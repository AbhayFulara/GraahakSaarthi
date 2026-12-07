const TaskModel = require('../models/taskModel');
const CaseModel = require('../models/caseModel');
const { successResponse, errorResponse } = require('../utils/response');

class TaskController {
  static async listAll(req, res) {
    try {
      const tasks = await TaskModel.findAllByUser(req.user.id);
      return successResponse(res, {
        statusCode: 200,
        message: 'Tasks retrieved successfully.',
        data: tasks,
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to retrieve tasks.', error: error.message });
    }
  }

  static async listByCase(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) {
        return errorResponse(res, { statusCode: 404, message: `Case with ID ${id} not found.` });
      }
      const tasks = await TaskModel.findByCaseAndUser(id, req.user.id);
      return successResponse(res, {
        statusCode: 200,
        message: 'Case tasks retrieved successfully.',
        data: tasks,
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to retrieve case tasks.', error: error.message });
    }
  }

  static async createForCase(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) {
        return errorResponse(res, { statusCode: 404, message: `Case with ID ${id} not found.` });
      }
      const { title, due_date, dueDate, notes } = req.body || {};
      if (!title || typeof title !== 'string' || !title.trim()) {
        return errorResponse(res, { statusCode: 400, message: 'Task title is required.' });
      }
      const task = await TaskModel.createTask({
        case_id: id,
        user_id: req.user.id,
        title,
        due_date: due_date ?? dueDate ?? null,
        notes: notes ?? null,
      });
      return successResponse(res, {
        statusCode: 201,
        message: 'Follow-up task created.',
        data: task,
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to create task.', error: error.message });
    }
  }

  static async updateTask(req, res) {
    try {
      const { taskId } = req.params;
      const { title, due_date, dueDate, notes, completed } = req.body || {};
      const updated = await TaskModel.updateTaskByUser(taskId, req.user.id, {
        title,
        due_date: due_date !== undefined ? due_date : dueDate,
        notes,
        completed,
      });
      if (!updated) {
        return errorResponse(res, { statusCode: 404, message: 'Task not found.' });
      }
      return successResponse(res, {
        statusCode: 200,
        message: 'Task updated.',
        data: updated,
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to update task.', error: error.message });
    }
  }

  static async deleteTask(req, res) {
    try {
      const { taskId } = req.params;
      const deleted = await TaskModel.deleteTaskByUser(taskId, req.user.id);
      if (!deleted) {
        return errorResponse(res, { statusCode: 404, message: 'Task not found.' });
      }
      return successResponse(res, {
        statusCode: 200,
        message: 'Task deleted.',
        data: { deleted: true, id: String(taskId) },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to delete task.', error: error.message });
    }
  }
}

module.exports = TaskController;
