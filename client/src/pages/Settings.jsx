import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Ask, Field, Form } from '../components/ui.jsx';
import { Avatar } from '../components/Shell.jsx';

/* Pictures are cropped and shrunk in the browser before upload. */
async function toAvatar(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 192, 192);
  return canvas.toDataURL('image/jpeg', 0.85);
}

const Section = ({ title, children }) => (
  <section className="d-grid gap-4 border-top border-line py-6 md-grid-cols--12rem_1fr">
    <h2>{title}</h2>
    <div className="max-w-md">{children}</div>
  </section>
);

export default function Settings() {
  const { user, setUser, prefs, setPrefs, theme, toggleTheme, notify, fail } = useApp();
  const navigate = useNavigate();
  const [ask, setAsk] = useState(null);

  const update = async (body) => {
    const data = await api('/auth/me', { method: 'PATCH', body });
    setUser(data.user);
    notify('Profile saved');
  };
  const picture = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      await update({ avatar: await toAvatar(file) });
    } catch (error) {
      fail(new Error(error.name === 'InvalidStateError' ? 'That file is not a picture' : error.message));
    }
  };

  return (
    <div className="page max-w-3xl">
      <h1 className="mb-4">Settings</h1>
      <Section title="Profile">
        <div className="mb-4 d-flex align-items-center gap-3">
          <Avatar user={user} size={64} />
          <label className="btn btn-sm cursor-pointer">Upload picture<input type="file" accept="image/png,image/jpeg,image/webp" className="visually-hidden" onChange={picture} /></label>
          {user.avatar && <button type="button" className="btn btn-sm" onClick={() => update({ avatar: '' }).catch(fail)}>Remove</button>}
        </div>
        <Form submit="Save profile" onSubmit={update}>
          <Field label="Name"><input name="name" className="input" defaultValue={user.name} required minLength={2} maxLength={60} /></Field>
          <Field label="About you"><textarea name="bio" className="input" rows={3} maxLength={300} defaultValue={user.bio} /></Field>
          <p className="muted fs-sm">{user.email}{user.role === 'admin' && ' · Administrator'}</p>
        </Form>
      </Section>

      <Section title="Editor">
        <div className="space-y-2 fs-sm">
          <Field label="Font size">
            <select className="input" value={prefs.fontSize} onChange={(e) => setPrefs({ fontSize: Number(e.target.value) })}>{[12, 13, 14, 16, 18, 20, 24].map((n) => <option key={n} value={n}>{n}px</option>)}</select>
          </Field>
          <Field label="Indent">
            <select className="input" value={prefs.tabSize} onChange={(e) => setPrefs({ tabSize: Number(e.target.value) })}><option value={2}>2 spaces</option><option value={4}>4 spaces</option></select>
          </Field>
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={prefs.wordWrap} onChange={(e) => setPrefs({ wordWrap: e.target.checked })} /> Wrap long lines</label>
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={prefs.minimap} onChange={(e) => setPrefs({ minimap: e.target.checked })} /> Show minimap</label>
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={theme === 'dark'} onChange={toggleTheme} /> Dark theme</label>
          <p className="muted pt-2">Shortcuts: Ctrl+S save, Ctrl+Shift+S format, Ctrl+F find, Ctrl+H replace, F1 all editor commands.</p>
        </div>
      </Section>

      <Section title="Password">
        <Form
          submit={user.hasPassword ? 'Change password' : 'Set password'}
          onSubmit={async (body, form) => {
            const data = await api('/auth/password', { method: 'PUT', body });
            setUser(data.user);
            form.reset();
            notify('Password changed. Other devices are signed out.');
          }}
        >
          {user.hasPassword && <Field label="Current password"><input name="current" type="password" className="input" required autoComplete="current-password" /></Field>}
          <Field label="New password" hint="At least 8 characters."><input name="password" type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
        </Form>
      </Section>

      <Section title="Account">
        <p className="muted mb-3 fs-sm">Deleting your account removes your projects, versions and history for good.</p>
        <button type="button" className="btn btn-danger" onClick={() => setAsk({ title: 'Delete account', message: 'This cannot be undone.', label: `Type ${user.email} to confirm`, max: 120, action: 'Delete my account', danger: true, run: async (value) => {
          if (value !== user.email) throw new Error('The e-mail does not match');
          await api('/auth/me', { method: 'DELETE' });
          setUser(null);
          navigate('/');
        } })}>Delete account</button>
      </Section>
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
