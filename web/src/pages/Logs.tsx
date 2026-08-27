import { useEffect, useState } from 'react';
import { api } from '../api';

interface LogItem {
  id: number;
  type: string;
  time: string;
  description: string;
}

const TYPES = ['RAG解析日志', 'Agent执行日志', '多平台配置日志', '账号操作日志', '用例审核日志', 'PRD管理日志', '提示词配置日志', '用例管理日志'];

export default function Logs() {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [type, setType] = useState('');
  const [err, setErr] = useState('');

  function load() {
    const q = type ? `?type=${encodeURIComponent(type)}` : '';
    api
      .get<{ logs: LogItem[] }>(`/logs${q}`)
      .then((r) => setLogs(r.logs))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, [type]);

  return (
    <div className="panel">
      <h3>
        全平台日志
        <span style={{ display: 'flex', gap: 8 }}>
          <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: 160 }}>
            <option value="">全部类型</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button className="btn btn-blue" onClick={load}>
            刷新
          </button>
        </span>
      </h3>
      {err && <div className="alert alert-err">{err}</div>}
      <table>
        <thead>
          <tr>
            <th>日志类型</th>
            <th>时间</th>
            <th>简要描述</th>
          </tr>
        </thead>
        <tbody>
          {logs.length === 0 ? (
            <tr>
              <td colSpan={3} className="empty">
                暂无日志
              </td>
            </tr>
          ) : (
            logs.map((l) => (
              <tr key={l.id}>
                <td>{l.type}</td>
                <td>{l.time}</td>
                <td>{l.description}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
