import { useEffect, useRef, useState } from 'react';
import { api, ENVS, EXEC_MODES } from '../api';
import type { Execution } from '../types';

interface Repo {
  name: string;
  repo: string;
  branch: string;
}

export default function Execution() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [env, setEnv] = useState('测试环境');
  const [mode, setMode] = useState(EXEC_MODES[0]);
  const [exec, setExec] = useState<Execution | null>(null);
  const [err, setErr] = useState('');
  const [running, setRunning] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    api
      .get<{ repos: Repo[] }>('/settings')
      .then((r) => setRepos(r.repos))
      .catch(() => {});
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [exec?.log]);

  function saveRepos() {
    api
      .put('/settings/repos', { repos })
      .then(() => window.alert('仓库配置已保存'))
      .catch((e) => setErr(e.message));
  }

  async function start() {
    setErr('');
    setRunning(true);
    setExec(null);
    try {
      const r = await api.post<{ execution: Execution }>('/executions', { env, mode });
      setExec(r.execution);
      poll(r.execution.id);
    } catch (e) {
      setErr((e as Error).message);
      setRunning(false);
    }
  }

  function poll(id: number) {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(async () => {
      try {
        const r = await api.get<{ execution: Execution }>(`/executions/${id}`);
        setExec(r.execution);
        if (r.execution.status === 'done') {
          window.clearInterval(timerRef.current!);
          timerRef.current = null;
          setRunning(false);
        }
      } catch {
        window.clearInterval(timerRef.current!);
        timerRef.current = null;
        setRunning(false);
      }
    }, 800);
  }

  return (
    <>
      <div className="panel">
        <h3>多平台前端Git仓库配置（UI模式执行依赖）</h3>
        {err && <div className="alert alert-err">{err}</div>}
        {repos.map((r, i) => (
          <div key={i} className="sub-platform-block" style={{ border: '1px solid #334874', padding: 12, borderRadius: 8, margin: '10px 0', background: '#23375f' }}>
            <h4 style={{ marginBottom: 8 }}>
              {['①', '②', '③', '④', '⑤'][i] || `${i + 1}`} {r.name}
            </h4>
            <div className="input-item">
              <label>Git仓库地址</label>
              <input
                value={r.repo}
                onChange={(e) => setRepos((rs) => rs.map((x, j) => (j === i ? { ...x, repo: e.target.value } : x)))}
              />
            </div>
            <div className="input-item">
              <label>分支</label>
              <input
                value={r.branch}
                onChange={(e) => setRepos((rs) => rs.map((x, j) => (j === i ? { ...x, branch: e.target.value } : x)))}
              />
            </div>
          </div>
        ))}
        <button className="btn btn-blue" onClick={saveRepos}>
          保存配置
        </button>
      </div>

      <div className="panel">
        <h3>新建Agent自动化执行任务</h3>
        <div className="row">
          <div className="input-item">
            <label>选择执行环境（生产环境禁止Agent执行）</label>
            <select value={env} onChange={(e) => setEnv(e.target.value)}>
              {ENVS.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
              <option disabled>生产环境【禁止Agent执行】</option>
            </select>
          </div>
          <div className="input-item">
            <label>执行模式</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              {EXEC_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button className="btn btn-cyan" onClick={start} disabled={running}>
          {running ? '执行中…' : '启动Agent执行任务'}
        </button>
      </div>

      <div className="panel">
        <h3>执行实时日志面板 {exec && <span className="muted">（任务 {exec.taskId}）</span>}</h3>
        <div
          ref={logRef}
          style={{ background: '#0F172A', padding: 12, minHeight: 160, maxHeight: 360, overflow: 'auto', fontFamily: 'Consolas, monospace', fontSize: 12, whiteSpace: 'pre-wrap', borderRadius: 6 }}
        >
          {exec ? exec.log : '[Agent] 等待启动执行任务…'}
        </div>
      </div>
    </>
  );
}
