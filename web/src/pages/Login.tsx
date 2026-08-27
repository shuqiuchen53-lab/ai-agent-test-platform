import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await login(username.trim(), password);
      nav('/');
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h1>AI+Agent 自动化测试平台</h1>
        <div className="sub">多平台 · 多环境 · 全流程智能测试闭环</div>
        {err && <div className="alert alert-err">{err}</div>}
        <div className="input-item">
          <label>登录用户名</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </div>
        <div className="input-item">
          <label>登录密码</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn btn-cyan" style={{ width: '100%', marginTop: 8 }} disabled={busy}>
          {busy ? '登录中…' : '登录'}
        </button>
        <div className="muted" style={{ marginTop: 14, textAlign: 'center' }}>
          默认账号：admin / admin123
        </div>
      </form>
    </div>
  );
}
