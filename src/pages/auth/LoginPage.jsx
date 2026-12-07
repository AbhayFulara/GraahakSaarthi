import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LogIn, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Button, Card, Input } from '../../components/common';
import { useAuth } from '../../context/AuthContext';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated) {
    navigate(redirectTo, { replace: true });
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      toast.success(`Welcome back, ${user.full_name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="gs-container" style={{ paddingBlock: 48, maxWidth: 480 }}>
        <Card
          title="Sign in to GraahakSaarthi"
          subtitle="Access your consumer complaint cases, evidence, AI analysis, and escalation tracking."
        >
          <form onSubmit={handleSubmit} className="gs-stack">
            {errorMsg && (
              <div className="gs-banner gs-banner-danger" role="alert">
                <span>{errorMsg}</span>
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />

            <Input
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            />

            <Button type="submit" variant="primary" icon={LogIn} loading={submitting} block>
              Sign In
            </Button>

            <div className="gs-text-xs gs-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={14} color="var(--color-accent-green)" />
              <span>Authenticated via HS256 JWT &amp; MySQL ownership isolation.</span>
            </div>

            <div className="gs-text-sm" style={{ textAlign: 'center', paddingTop: 6 }}>
              New to GraahakSaarthi?{' '}
              <Link to="/auth/register" style={{ fontWeight: 700 }}>
                Create Consumer Account
              </Link>
            </div>
          </form>
        </Card>
      </div>
    </PublicLayout>
  );
}
