import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Field, Form } from '../components/ui.jsx';

function GoogleButton({ clientId }) {
  const { setUser, fail } = useApp();
  const ref = useRef(null);
  useEffect(() => {
    const render = () => {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => api('/auth/google', { method: 'POST', body: { credential } }).then((d) => setUser(d.user)).catch(fail),
      });
      window.google.accounts.id.renderButton(ref.current, { width: 300, theme: 'outline' });
    };
    if (window.google?.accounts) return render();
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = render;
    document.head.append(script);
    return undefined;
  }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className="mt-4 d-flex justify-content-center" />;
}

const TITLES = { login: 'Log in', register: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password' };

export default function Auth({ mode }) {
  const { user, setUser, server } = useApp();
  const { token } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [done, setDone] = useState('');
  const from = location.state?.from || '/dashboard';

  useEffect(() => setDone(''), [mode]);
  if (user && (mode === 'login' || mode === 'register')) return <Navigate to={from} replace />;

  const submit = async (values) => {
    if (mode === 'login' || mode === 'register') {
      const body = mode === 'login' ? { ...values, remember: values.remember === 'on' } : values;
      const data = await api(`/auth/${mode}`, { method: 'POST', body });
      setUser(data.user);
      navigate(from, { replace: true });
    } else {
      const data = await api(`/auth/${mode}`, { method: 'POST', body: mode === 'reset' ? { ...values, token } : values });
      setDone(data.message);
    }
  };

  return (
    <div className="hero-glow mx-auto max-w-md px-4 py-16">
      <div className="card glass p-7">
      <h1 className="mb-5 text-center">{TITLES[mode]}</h1>
      {done ? <p className="card p-4" role="status">{done}</p> : (
        <Form key={mode} onSubmit={submit} submit={{ login: 'Log in', register: 'Sign up', forgot: 'Send reset link', reset: 'Save password' }[mode]} className="space-y-3 [&>button]:w-full">
          {mode === 'register' && <Field label="Name"><input name="name" className="input" required minLength={2} maxLength={60} autoComplete="name" /></Field>}
          {mode !== 'reset' && <Field label="E-mail"><input name="email" type="email" className="input" required autoComplete="email" /></Field>}
          {mode !== 'forgot' && (
            <Field label={mode === 'reset' ? 'New password' : 'Password'} hint={mode === 'login' ? undefined : 'At least 8 characters.'}>
              <input name="password" type="password" className="input" required minLength={mode === 'login' ? undefined : 8} maxLength={72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </Field>
          )}
          {mode === 'login' && (
            <div className="d-flex align-items-center justify-content-between fs-sm">
              <label className="d-flex align-items-center gap-1-5"><input name="remember" type="checkbox" defaultChecked /> Remember me</label>
              <Link to="/forgot" className="text-accent">Forgot password?</Link>
            </div>
          )}
        </Form>
      )}
      {server.googleClientId && (mode === 'login' || mode === 'register') && <GoogleButton clientId={server.googleClientId} />}
      <p className="muted mt-5 fs-sm">
        {mode === 'login' && <>New here? <Link to="/register" className="text-accent">Create an account</Link></>}
        {mode === 'register' && <>Already registered? <Link to="/login" className="text-accent">Log in</Link></>}
        {(mode === 'forgot' || mode === 'reset') && <Link to="/login" className="text-accent">Back to log in</Link>}
      </p>
      </div>
    </div>
  );
}
