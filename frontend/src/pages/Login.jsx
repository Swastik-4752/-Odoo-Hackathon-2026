import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Mail, Lock, User, KeyRound, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../utils/axiosInstance';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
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

  const TITLES = { login: 'Sign in to AssetFlow', signup: 'Create an account', forgot: 'Reset your password', reset: 'Set new password' };

  const quickLogin = (email, password) => {
    setForm((f) => ({ ...f, email, password }));
    setMode('login');
  };

  const demos = [
    { label: 'Admin', email: 'admin@assetflow.com', password: 'Admin@123' },
    { label: 'Manager', email: 'manager@assetflow.com', password: 'Demo@123' },
    { label: 'Dept Head', email: 'head.it@assetflow.com', password: 'Demo@123' },
    { label: 'Employee', email: 'priya@assetflow.com', password: 'Demo@123' },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-2xl shadow-lg mb-4">
            <Boxes size={28} className="text-white" strokeWidth={1.8} />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            <span className="text-blue-600">Asset</span>Flow
          </h1>
          <p className="text-sm text-gray-500 mt-1">Enterprise Asset & Resource Management</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">{TITLES[mode]}</h2>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3.5 py-3 text-sm">
              <span className="mt-0.5 flex-shrink-0 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">!</span>
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-3.5 py-3 text-sm">
              {notice}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Full name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" value={form.name} onChange={set('name')} placeholder="Jane Doe" required />
                </div>
              </div>
            )}
            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Email</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" required />
                </div>
              </div>
            )}
            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">Reset token</label>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" value={form.token} onChange={set('token')} required />
                </div>
              </div>
            )}
            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                  {mode === 'reset' ? 'New password' : 'Password'}
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={6} />
                </div>
              </div>
            )}

            <button className="btn-primary w-full flex items-center justify-center gap-2 mt-2" disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy ? 'Please wait…' : TITLES[mode]}
            </button>
          </form>

          <div className="mt-5 flex justify-between text-sm">
            {mode === 'login' ? (
              <>
                <button className="text-blue-600 hover:underline" onClick={() => { setMode('signup'); setError(''); }}>Create account</button>
                <button className="text-gray-500 hover:underline" onClick={() => { setMode('forgot'); setError(''); }}>Forgot password?</button>
              </>
            ) : (
              <button className="text-blue-600 hover:underline flex items-center gap-1" onClick={() => { setMode('login'); setError(''); }}>
                <ArrowLeft size={14} /> Back to sign in
              </button>
            )}
          </div>
        </div>

        {/* Demo logins */}
        <div className="bg-white/70 backdrop-blur-sm rounded-xl border border-gray-200 p-4 mt-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Quick demo login</p>
          <div className="grid grid-cols-2 gap-2">
            {demos.map((d) => (
              <button
                key={d.email}
                className="text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                onClick={() => quickLogin(d.email, d.password)}
              >
                <div className="text-xs font-semibold text-gray-700">{d.label}</div>
                <div className="text-[11px] text-gray-400 truncate">{d.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
