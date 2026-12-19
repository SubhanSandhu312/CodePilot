import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Code2, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useApp } from '../app-context.jsx';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-semibold no-underline">
      <span className="grid size-7 place-items-center rounded-lg bg-accent text-accent-text"><Code2 size={16} /></span>
      CodePilot
    </Link>
  );
}

export function ThemeButton() {
  const { theme, toggleTheme } = useApp();
  return (
    <button type="button" className="btn btn-icon" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

export function Avatar({ user, size = 28 }) {
  return user.avatar
    ? <img src={user.avatar} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="grid place-items-center rounded-full bg-accent-soft text-sm font-semibold" style={{ width: size, height: size }}>{user.name[0].toUpperCase()}</span>;
}

export default function Shell() {
  const { user, logout, fail } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const links = user
    ? [['/dashboard', 'Dashboard'], ['/workspace', 'Projects'], ['/ai', 'AI Studio'], ['/learn', 'Learn'], ['/challenges', 'Challenges'], ['/gallery', 'Community']]
    : [['/gallery', 'Community']];

  const nav = links.map(([to, label]) => (
    <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `rounded-full px-3 py-1.5 text-sm no-underline ${isActive ? 'bg-accent-soft font-medium text-accent' : 'muted hover:text-text'}`}>
      {label}
    </NavLink>
  ));

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-2">Skip to content</a>
      <header className="sticky top-3 z-20 mx-3 mt-3 sm:mx-auto sm:w-full sm:max-w-6xl">
        <div className="glass flex h-13 items-center gap-4 rounded-full px-4">
          <Logo />
          <nav className="hidden gap-0.5 lg:flex" aria-label="Main">{nav}</nav>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeButton />
            {user ? (
              <>
                <Link to="/settings" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-sm no-underline" aria-label="Settings and profile">
                  <Avatar user={user} />
                  <span className="hidden max-w-32 truncate sm:inline">{user.name}</span>
                </Link>
                <button type="button" className="btn btn-icon" aria-label="Log out" onClick={() => logout().then(() => navigate('/')).catch(fail)}><LogOut size={17} /></button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-sm">Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
              </>
            )}
            <button type="button" className="btn btn-icon lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Menu size={18} /></button>
          </div>
        </div>
        {open && <nav className="glass mt-2 flex flex-col rounded-3xl p-2 lg:hidden" aria-label="Main">{nav}</nav>}
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="muted py-4 text-center text-xs"><Link to="/admin" className="no-underline hover:text-text">Admin portal</Link></footer>
    </div>
  );
}
