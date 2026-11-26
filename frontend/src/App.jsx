import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const CATEGORIES = ['technical', 'billing', 'account', 'general'];

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const d = await api(`/auth/${mode}`, { method: 'POST', body: mode === 'login' ? { email: f.email, password: f.password } : f });
      onAuth(d);
    } catch (x) { setErr(x.message); }
  };
  return (
    <form className="card auth" onSubmit={submit}>
      <h2>{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
      {mode === 'register' && <input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
      <input placeholder="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <input placeholder="Password (min 8)" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      {err && <p className="err">{err}</p>}
      <button>{mode === 'login' ? 'Login' : 'Register'}</button>
      <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === 'login' ? 'register' : 'login'); }}>
        {mode === 'login' ? 'Need an account?' : 'Have an account?'}
      </a>
    </form>
  );
}

function NewTicket({ token, onDone }) {
  const [f, setF] = useState({ title: '', description: '', category: 'general', priority: 'medium' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { await api('/tickets', { method: 'POST', token, body: f }); setF({ ...f, title: '', description: '' }); onDone(); }
    catch (x) { setErr(x.message); }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h3>New ticket</h3>
      <input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <textarea placeholder="Describe the issue" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="row">
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{PRIORITIES.map((c) => <option key={c}>{c}</option>)}</select>
        <button>Submit</button>
      </div>
      {err && <p className="err">{err}</p>}
    </form>
  );
}

function Detail({ id, token, user, onChange, onBack }) {
  const [d, setD] = useState(null);
  const [log, setLog] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    setD((await api(`/tickets/${id}`, { token })).data);
    setLog((await api(`/tickets/${id}/activity`, { token })).data);
  }, [id, token]);
  useEffect(() => { load(); }, [load]);
  if (!d) return <p>Loading…</p>;
  const { ticket, comments } = d;
  const run = async (fn) => { setErr(''); try { await fn(); await load(); onChange(); } catch (x) { setErr(x.message); } };
  const manage = (body) => run(() => api(`/tickets/${id}/manage`, { method: 'PATCH', token, body }));
  const del = () => run(async () => { await api(`/tickets/${id}`, { method: 'DELETE', token }); onBack(); });
  return (
    <div className="card">
      <button className="link" onClick={onBack}>← Back</button>
      <h3>{ticket.title} <span className={`badge ${ticket.status}`}>{ticket.status}</span></h3>
      <p>{ticket.description}</p>
      <p className="muted">{ticket.category} · {ticket.priority} · by {ticket.createdBy?.name}</p>
      {user.role === 'admin' && (
        <div className="row">
          <select value={ticket.status} onChange={(e) => manage({ status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <select value={ticket.priority} onChange={(e) => manage({ priority: e.target.value })}>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
      )}
      {ticket.status === 'open' && <button className="danger" onClick={del}>Delete ticket</button>}
      {err && <p className="err">{err}</p>}
      <h4>Comments</h4>
      {comments.map((c) => <div key={c._id} className="comment"><b>{c.author.name}</b> <i>({c.author.role})</i><br />{c.message}</div>)}
      <form className="row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/tickets/${id}/comments`, { method: 'POST', token, body: { message: msg } }); setMsg(''); }); }}>
        <input placeholder="Add a comment…" value={msg} onChange={(e) => setMsg(e.target.value)} /><button>Send</button>
      </form>
      <h4>Activity log</h4>
      <ul className="muted">{log.map((l) => <li key={l._id}>{new Date(l.createdAt).toLocaleString()} — {l.event} by {l.actor?.name}</li>)}</ul>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => JSON.parse(localStorage.getItem('auth') || 'null'));
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [notes, setNotes] = useState({ data: [], unread: 0 });
  const [filters, setFilters] = useState({ status: '', priority: '', search: '' });
  const [page, setPage] = useState({ page: 1, pages: 1 });
  const [sel, setSel] = useState(null);
  const token = auth?.token;

  const load = useCallback(async (p = 1) => {
    if (!token) return;
    const q = new URLSearchParams({ page: p, limit: 8, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) });
    try {
      const t = await api(`/tickets?${q}`, { token });
      setTickets(t.data); setPage(t.pagination);
      setStats((await api('/stats', { token })).data);
      setNotes(await api('/notifications', { token }));
    } catch (e) { if (/token|Authentication/i.test(e.message)) logout(); }
  }, [token, filters]);
  useEffect(() => { load(1); }, [load]);

  const onAuth = (d) => { localStorage.setItem('auth', JSON.stringify(d)); setAuth(d); };
  const logout = () => { localStorage.removeItem('auth'); setAuth(null); };

  if (!auth) return <Auth onAuth={onAuth} />;
  return (
    <div className="wrap">
      <header>
        <h2>Helpdesk <small>({auth.user.role})</small></h2>
        <div>🔔 {notes.unread} · {auth.user.name} <button onClick={logout}>Logout</button></div>
      </header>
      {stats && <div className="stats">
        <div className="card"><b>{stats.total}</b><br />Total</div>
        {STATUSES.map((s) => <div key={s} className="card"><b>{stats.byStatus[s] || 0}</b><br />{s}</div>)}
      </div>}
      {sel ? <Detail id={sel} token={token} user={auth.user} onChange={() => load(page.page)} onBack={() => { setSel(null); load(page.page); }} /> : (
        <>
          {auth.user.role === 'user' && <NewTicket token={token} onDone={() => load(1)} />}
          <div className="card">
            <div className="row">
              <input placeholder="Search…" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
              <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All status</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}><option value="">All priority</option>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <table><thead><tr><th>Title</th><th>By</th><th>Priority</th><th>Status</th></tr></thead>
              <tbody>{tickets.map((t) => (
                <tr key={t._id} onClick={() => setSel(t._id)}><td>{t.title}</td><td>{t.createdBy?.name}</td><td>{t.priority}</td><td><span className={`badge ${t.status}`}>{t.status}</span></td></tr>
              ))}</tbody></table>
            {!tickets.length && <p className="muted">No tickets found.</p>}
            <div className="row">
              <button disabled={page.page <= 1} onClick={() => load(page.page - 1)}>Prev</button>
              <span>Page {page.page} / {page.pages || 1}</span>
              <button disabled={page.page >= page.pages} onClick={() => load(page.page + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
