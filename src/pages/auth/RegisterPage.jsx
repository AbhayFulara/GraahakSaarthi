import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UserPlus } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, Card, Input } from '../../components/common';
import { useAuth } from '../../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (form.password !== form.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!form.acceptedTerms) {
      setErrorMsg('Please accept the platform disclaimer and terms to register.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone_number: form.phone_number.trim() || undefined,
        password: form.password,
        consent_accepted: Boolean(form.acceptedTerms),
      });
      toast.success(`Account created! Welcome, ${user.full_name}.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="gs-container" style={{ paddingBlock: 42, maxWidth: 520 }}>
        <Card
          title="Create Consumer Account"
          subtitle="Register to save cases, upload documents, run AI analysis, and prepare consumer commission packages."
        >
          <form onSubmit={handleSubmit} className="gs-stack">
            {errorMsg && (
              <div className="gs-banner gs-banner-danger" role="alert">
                <span>{errorMsg}</span>
              </div>
            )}

            <Input
              label="Full Name"
              required
              placeholder="e.g. Rahul Sharma"
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
            />

            <div className="gs-grid-2">
              <Input
                label="Email Address"
                type="email"
                required
                placeholder="rahul@example.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              />
              <Input
                label="Mobile Number (Optional)"
                placeholder="e.g. 9876543210"
                value={form.phone_number}
                onChange={(e) => setForm((p) => ({ ...p, phone_number: e.target.value }))}
              />
            </div>

            <div className="gs-grid-2">
              <Input
                label="Password"
                type="password"
                required
                placeholder="Min 8 chars, A-z, 0-9, symbol"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              />
              <Input
                label="Confirm Password"
                type="password"
                required
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              />
            </div>

            <p className="gs-text-xs gs-muted">
              Password requirement: minimum 8 characters with uppercase, lowercase, digit, and special character.
            </p>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={form.acceptedTerms}
                onChange={(e) => setForm((p) => ({ ...p, acceptedTerms: e.target.checked }))}
                style={{ marginTop: 3 }}
              />
              <span>
                I understand GraahakSaarthi is an assistive consumer-rights workspace and not an official government filing portal.
              </span>
            </label>

            <Button type="submit" variant="accent" icon={UserPlus} loading={submitting} block>
              Create Account &amp; Open Dashboard
            </Button>

            <div className="gs-text-sm" style={{ textAlign: 'center', paddingTop: 4 }}>
              Already have an account?{' '}
              <Link to="/auth/login" style={{ fontWeight: 700 }}>
                Sign In
              </Link>
            </div>
          </form>
        </Card>
      </div>
    </PublicLayout>
  );
}
