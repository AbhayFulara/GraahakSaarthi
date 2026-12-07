import { api, extractApiError } from './api';

export const authService = {
  async register({ full_name, email, phone_number, password, consent_accepted = true }) {
    try {
      const payload = { full_name, email, password, consent_accepted };
      if (phone_number && phone_number.trim()) {
        payload.phone_number = phone_number.trim();
      }
      const { data } = await api.post('/auth/register', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Registration failed.'));
    }
  },

  async login({ email, password }) {
    try {
      const { data } = await api.post('/auth/login', { email, password });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Invalid email or password.'));
    }
  },

  async logout() {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // Clear local session regardless
    }
  },

  async getMe() {
    try {
      const { data } = await api.get('/auth/me');
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load account profile.'));
    }
  },

  async updateProfile({ full_name, phone_number }) {
    try {
      const { data } = await api.patch('/auth/profile', { full_name, phone_number });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not update profile.'));
    }
  },

  async changePassword({ current_password, new_password }) {
    try {
      const { data } = await api.post('/auth/change-password', { current_password, new_password });
      return data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not update password.'));
    }
  },

  async exportPersonalData() {
    try {
      const { data } = await api.get('/auth/export');
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to export personal data.'));
    }
  },

  async deleteAccount() {
    try {
      const { data } = await api.delete('/auth/account');
      return data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to delete account.'));
    }
  },
};
