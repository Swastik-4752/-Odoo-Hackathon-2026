import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../utils/axiosInstance';
import Banner from '../components/ui/Banner';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // login | signup | forgot | reset
  const [form, setForm] = useState({ name: '', email: '', password: '', token: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setNotice(''); setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        navigate('/');
      } else if (mode === 'signup') {
        await api.post('/auth/signup', { name: form.name, email: form.email, password: form.password });
        setNotice('Account created — log in below. New accounts start as Employee; an Admin assigns roles.');
        setMode('login');
      } else if (mode === 'forgot') {
        const res = await api.post('/auth/forgot-password', { email: form.email });
        setNotice(res.data.message);
        setMode('reset');
      } else if (mode === 'reset') {
        await api.post('/auth/reset-password', { token: form.token, password: form.password });
        setNotice('Password reset — log in with your new password.');
        setMode('login');
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const TITLES = { login: 'Sign in', signup: 'Create account', forgot: 'Forgot password', reset: 'Reset password' };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-3xl font-bold tracking-tight text-gray-900">
            <span className="text-primary">Asset</span>Flow
          </div>
          <p className="text-sm text-gray-500 mt-1">Enterprise Asset & Resource Management</p>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">{TITLES[mode]}</h2>
          <div className="space-y-3 mb-4">
            {error && <Banner type="error" onClose={() => setError('')}>{error}</Banner>}
            {notice && <Banner type="success" onClose={() => setNotice('')}>{notice}</Banner>}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="label">Full name</label>
                <input className="input" value={form.name} onChange={set('name')} placeholder="Jane Doe" required />
              </div>
            )}
            {mode !== 'reset' && (
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" required />
              </div>
            )}
            {mode === 'reset' && (
              <div>
                <label className="label">Reset token (from server console)</label>
                <input className="input" value={form.token} onChange={set('token')} required />
              </div>
            )}
            {mode !== 'forgot' && (
              <div>
                <label className="label">{mode === 'reset' ? 'New password' : 'Password'}</label>
                <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={6} />
              </div>
            )}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? 'Please wait…' : TITLES[mode]}
            </button>
          </form>

          <div className="mt-4 flex justify-between text-sm">
            {mode === 'login' ? (
              <>
                <button className="text-primary hover:underline" onClick={() => { setMode('signup'); setError(''); }}>Create account</button>
                <button className="text-gray-500 hover:underline" onClick={() => { setMode('forgot'); setError(''); }}>Forgot password?</button>
              </>
            ) : (
              <button className="text-primary hover:underline" onClick={() => { setMode('login'); setError(''); }}>← Back to sign in</button>
            )}
          </div>
        </div>

        <div className="card p-4 mt-4 text-xs text-gray-500 leading-relaxed">
          <div className="font-medium text-gray-700 mb-1">Demo logins (password: Demo@123)</div>
          admin@assetflow.com (Admin@123) · manager@assetflow.com · head.it@assetflow.com · priya@assetflow.com
        </div>
      </div>
    </div>
  );
}
