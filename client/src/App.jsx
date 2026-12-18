import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './app-context.jsx';
import Shell from './components/Shell.jsx';

const page = (name) => lazy(() => import(`./pages/${name}.jsx`));
const Landing = page('Landing');
const Auth = page('Auth');
const Dashboard = page('Dashboard');
const Workspace = page('Workspace');
const Editor = page('Editor');
const Gallery = page('Gallery');
const Shared = page('Shared');
const AIStudio = page('AIStudio');
const Learn = page('Learn');
const Videos = page('Videos');
const Challenges = page('Challenges');
const Challenge = page('Challenge');
const Settings = page('Settings');
const Admin = page('Admin');

const Loading = () => <p className="muted py-16 text-center">Loading…</p>;

function Protected({ admin = false }) {
  const { user } = useApp();
  const location = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

const NotFound = () => (
  <div className="page text-center">
    <h1>Page not found</h1>
    <Link to="/" className="btn mt-4">Go home</Link>
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Protected />}>
          <Route path="/p/:id" element={<Editor />} />
        </Route>
        <Route element={<Shell />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Auth mode="login" />} />
          <Route path="register" element={<Auth mode="register" />} />
          <Route path="forgot" element={<Auth mode="forgot" />} />
          <Route path="reset/:token" element={<Auth mode="reset" />} />
          <Route path="gallery" element={<Gallery />} />
          <Route path="gallery/:id" element={<Shared />} />
          <Route path="s/:token" element={<Shared />} />
          <Route element={<Protected />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="workspace" element={<Workspace />} />
            <Route path="ai" element={<AIStudio />} />
            <Route path="learn" element={<Learn />} />
            <Route path="videos" element={<Videos />} />
            <Route path="challenges" element={<Challenges />} />
            <Route path="challenges/:slug" element={<Challenge />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route element={<Protected admin />}>
            <Route path="admin" element={<Admin />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
