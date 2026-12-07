import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, HardDrive, KeyRound, Save, ShieldCheck, Trash2, User } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Button, Card, ConfirmDialog, Input, Select, Spinner } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../hooks/useSettings';
import { authService } from '../services/authService';
import { INDIAN_STATES } from '../utils/constants';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, logout, updateUserLocal } = useAuth();
  const { settings, storageSummary, loading, updateSettings, clearAllData } = useSettings();

  const [form, setForm] = useState({
    defaultState: '',
    confirmBeforeDelete: true,
  });
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone_number: user?.phone_number || '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [deleteAccOpen, setDeleteAccOpen] = useState(false);
  const [deletingAcc, setDeletingAcc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || '',
        phone_number: user.phone_number || '',
      });
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile(profileForm);
      updateUserLocal(updated);
      toast.success('Account profile updated in MySQL.');
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await authService.changePassword(pwForm);
      toast.success('Password updated and sessions revoked. Please sign in again.');
      setPwForm({ current_password: '', new_password: '' });
      logout();
    } catch (err) {
      toast.error(err.message || 'Could not update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleExportPersonalData = async () => {
    setExportingData(true);
    try {
      const payload = await authService.exportPersonalData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `graahaksaarthi-personal-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success('Personal data JSON exported.');
    } catch (err) {
      toast.error(err.message || 'Export failed.');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAcc(true);
    try {
      await authService.deleteAccount();
      toast.success('Account and personal records permanently deleted.');
      logout();
    } catch (err) {
      toast.error(err.message || 'Could not delete account.');
    } finally {
      setDeletingAcc(false);
      setDeleteAccOpen(false);
    }
  };

  useEffect(() => {
    if (!loading) {
      setForm({
        defaultState: settings.defaultState || '',
        confirmBeforeDelete: settings.confirmBeforeDelete ?? true,
      });
    }
  }, [loading, settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        defaultState: form.defaultState,
        confirmBeforeDelete: form.confirmBeforeDelete,
      });
      toast.success('Preferences updated.');
    } catch (err) {
      toast.error(err.message || 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearLocalData = async () => {
    setClearing(true);
    try {
      await clearAllData();
      toast.success('Local preferences reset. Cases remain stored on the server.');
      setClearConfirmOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not clear local data.');
    } finally {
      setClearing(false);
    }
  };

  return (
    <AppLayout title="Settings">
      <div className="gs-stack-lg">
        <div>
          <h1 className="gs-page-title">Preferences &amp; Workspace Settings</h1>
          <p className="gs-page-subtitle">
            Customize appearance, default state, and account workspace preferences.
          </p>
        </div>

        <div className="gs-banner gs-banner-info">
          <HardDrive size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Connected Account &amp; Server Persistence:</strong> Your cases, documents,
            timeline events, loss snapshots, and tasks are persisted via the GraahakSaarthi backend
            API &amp; MySQL database for your authenticated account. Theme and UI preferences stay in
            your browser session.
          </div>
        </div>

        {loading ? (
          <Spinner centered label="Loading preferences..." />
        ) : (
          <form onSubmit={handleSave} className="gs-stack-lg">
            <Card title="Interface Preferences">
              <div className="gs-stack">
                <div className="gs-grid-2">
                  <Select
                    label="Appearance Theme"
                    options={[
                      { value: 'light', label: 'Light Mode' },
                      { value: 'dark', label: 'Dark Mode' },
                    ]}
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  />
                  <Select
                    label="Default State / Union Territory (Optional)"
                    placeholder="Select state or UT"
                    options={INDIAN_STATES.map((st) => ({ value: st, label: st }))}
                    value={form.defaultState}
                    onChange={(e) => setForm((p) => ({ ...p, defaultState: e.target.value }))}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={form.confirmBeforeDelete}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, confirmBeforeDelete: e.target.checked }))
                    }
                  />
                  <span>Always ask for confirmation before deleting cases or documents</span>
                </label>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="submit" variant="primary" icon={Save} loading={saving}>
                    Save Preferences
                  </Button>
                </div>
              </div>
            </Card>
          </form>
        )}

        <Card
          title="Workspace Data Summary"
          subtitle="Live summary of your authenticated account records and browser UI preferences"
        >
          <div className="gs-stack">
            <div className="gs-grid-3">
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-surface-muted)',
                }}
              >
                <div className="gs-text-xs gs-muted">Saved Cases</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                  {storageSummary.caseCount}
                </div>
              </div>
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-surface-muted)',
                }}
              >
                <div className="gs-text-xs gs-muted">Saved Documents</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                  {storageSummary.documentCount}
                </div>
              </div>
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-surface-muted)',
                }}
              >
                <div className="gs-text-xs gs-muted">Saved Tasks</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                  {storageSummary.taskCount}
                </div>
              </div>
            </div>

            <div className="gs-row-between" style={{ paddingTop: 6 }}>
              <div className="gs-text-xs gs-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color="var(--color-accent-green)" />
                <span>Resetting clears local UI preferences; server-backed cases are unaffected.</span>
              </div>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => setClearConfirmOpen(true)}
              >
                Reset UI Preferences
              </Button>
            </div>
          </div>
        </Card>

        {user && (
          <div className="gs-grid-2">
            <Card title="Account Profile" subtitle={`Signed in as ${user.email}`}>
              <form onSubmit={handleSaveProfile} className="gs-stack">
                <Input
                  label="Full Name"
                  required
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, full_name: e.target.value }))}
                />
                <Input
                  label="Phone Number"
                  value={profileForm.phone_number}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone_number: e.target.value }))}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="submit" variant="primary" icon={User} loading={savingProfile}>
                    Update Profile
                  </Button>
                </div>
              </form>
            </Card>

            <Card title="Security &amp; Password" subtitle="Revokes all active sessions upon change">
              <form onSubmit={handleChangePassword} className="gs-stack">
                <Input
                  label="Current Password"
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                />
                <Input
                  label="New Password (min 8 chars)"
                  type="password"
                  required
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="submit" variant="secondary" icon={KeyRound} loading={savingPw}>
                    Change Password
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {user && (
          <Card
            title="Personal Data Export &amp; Account Deletion"
            subtitle="Download all your cases, tasks, and calculations as JSON, or permanently erase your account."
          >
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <Button
                variant="secondary"
                icon={Download}
                loading={exportingData}
                onClick={handleExportPersonalData}
              >
                Export My Personal Data (JSON)
              </Button>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => setDeleteAccOpen(true)}
              >
                Permanently Delete Account
              </Button>
            </div>
          </Card>
        )}
      </div>

      <ConfirmDialog
        isOpen={deleteAccOpen}
        onClose={() => setDeleteAccOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Permanently Delete Account"
        message="This will permanently delete your GraahakSaarthi account and all associated cases, documents metadata, loss calculations, and tasks from MySQL. This cannot be undone."
        confirmLabel="Delete My Account"
        loading={deletingAcc}
      />

      <ConfirmDialog
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleClearLocalData}
        title="Reset Local UI Preferences"
        message="This will reset local theme and UI preferences in this browser. Your cases and documents stored on the server are not deleted."
        confirmLabel="Reset Preferences"
        loading={clearing}
      />
    </AppLayout>
  );
}
