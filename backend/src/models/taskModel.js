const pool = require('../config/db');

class TaskModel {
  static _mapRow(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      case_id: String(row.case_id),
      user_id: String(row.user_id),
      title: row.title,
      due_date: row.due_date ? new Date(row.due_date).toISOString().slice(0, 10) : '',
      notes: row.notes || '',
      completed: Boolean(row.completed),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  static async findAllByUser(userId) {
    const [rows] = await pool.query(
      'SELECT * FROM case_tasks WHERE user_id = ? ORDER BY completed ASC, created_at DESC',
      [userId]
    );
    return rows.map((r) => this._mapRow(r));
  }

  static async findByCaseAndUser(caseId, userId) {
    const [rows] = await pool.query(
      'SELECT * FROM case_tasks WHERE case_id = ? AND user_id = ? ORDER BY completed ASC, created_at DESC',
      [caseId, userId]
    );
    return rows.map((r) => this._mapRow(r));
  }

  static async createTask({ case_id, user_id, title, due_date = null, notes = null }) {
    const cleanDate = due_date && String(due_date).trim() ? String(due_date).trim().slice(0, 10) : null;
    const [result] = await pool.query(
      'INSERT INTO case_tasks (case_id, user_id, title, due_date, notes, completed) VALUES (?, ?, ?, ?, ?, FALSE)',
      [case_id, user_id, title.trim(), cleanDate, notes ? notes.trim() : null]
    );
    const [rows] = await pool.query('SELECT * FROM case_tasks WHERE id = ?', [result.insertId]);
    return this._mapRow(rows[0]);
  }

  static async updateTaskByUser(taskId, userId, patch = {}) {
    const [existing] = await pool.query(
      'SELECT * FROM case_tasks WHERE id = ? AND user_id = ? LIMIT 1',
      [taskId, userId]
    );
    if (!existing.length) return null;

    const sets = [];
    const params = [];
    if (patch.title !== undefined) {
      sets.push('title = ?');
      params.push(String(patch.title).trim());
    }
    if (patch.due_date !== undefined) {
      sets.push('due_date = ?');
      params.push(patch.due_date && String(patch.due_date).trim() ? String(patch.due_date).trim().slice(0, 10) : null);
    }
    if (patch.notes !== undefined) {
      sets.push('notes = ?');
      params.push(patch.notes ? String(patch.notes).trim() : null);
    }
    if (patch.completed !== undefined) {
      sets.push('completed = ?');
      params.push(Boolean(patch.completed));
    }

    if (sets.length === 0) return this._mapRow(existing[0]);

    params.push(taskId, userId);
    await pool.query(`UPDATE case_tasks SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`, params);
    const [rows] = await pool.query('SELECT * FROM case_tasks WHERE id = ?', [taskId]);
    return this._mapRow(rows[0]);
  }

  static async deleteTaskByUser(taskId, userId) {
    const [result] = await pool.query('DELETE FROM case_tasks WHERE id = ? AND user_id = ?', [taskId, userId]);
    return result.affectedRows > 0;
  }
}

module.exports = TaskModel;
