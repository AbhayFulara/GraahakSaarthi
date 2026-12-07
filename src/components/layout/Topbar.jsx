import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Menu, Plus, Settings, User } from 'lucide-react';
import { Button, ThemeToggle } from '../common';
import { useAuth } from '../../context/AuthContext';

export function Topbar({ title = 'Consumer Workspace', onOpenSidebar }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth/login');
  };

  return (
    <header className="gs-topbar">
      <div className="gs-topbar-left">
        <button
          type="button"
          className="gs-btn gs-btn-ghost gs-btn-sm gs-mobile-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation sidebar"
        >
          <Menu size={20} />
        </button>
        <span className="gs-topbar-title">{title}</span>
      </div>

      <div className="gs-topbar-right">
        {isAuthenticated ? (
          <span
            className="gs-user-chip gs-desktop-only"
            title={`Signed in as ${user?.email || ''}`}
          >
            <User size={14} color="var(--color-accent-green)" />
            <span>{user?.full_name || user?.email || 'Consumer'}</span>
          </span>
        ) : (
          <Link to="/auth/login" className="gs-desktop-only">
            <Button variant="secondary" size="sm" icon={LogIn}>
              Sign In
            </Button>
          </Link>
        )}

        <ThemeToggle />

        <Link to="/case/new" className="gs-desktop-only">
          <Button variant="accent" size="sm" icon={Plus}>
            New Complaint
          </Button>
        </Link>

        <Link
          to="/settings"
          className="gs-btn gs-btn-ghost gs-btn-sm"
          aria-label="Preferences and account settings"
          title="Settings"
        >
          <Settings size={18} />
        </Link>

        {isAuthenticated && (
          <button
            type="button"
            className="gs-btn gs-btn-ghost gs-btn-sm"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign Out"
          >
            <LogOut size={18} />
          </button>
        )}
      </div>
    </header>
  );
}
