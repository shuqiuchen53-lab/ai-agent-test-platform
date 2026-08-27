import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { DashboardData } from '../types';

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .get<DashboardData>('/dashboard')
      .then(setData)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="alert alert-err">{err}</div>;
  if (!data) return <div className="empty">加载中…</div>;

  const s = data.stats;
  return (
    <>
      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-icon">📄</div>
          <div>
            <div className="stat-num">{s.prdTotal}</div>
            <div className="stat-desc">PRD文档总数</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📚</div>
          <div>
            <div className="stat-num">{s.ragTotal}</div>
            <div className="stat-desc">RAG入库文档</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🧪</div>
          <div>
            <div className="stat-num">{s.caseTotal}</div>
            <div className="stat-desc">测试用例总数</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🤖</div>
          <div>
            <div className="stat-num">{s.aiCases}</div>
            <div className="stat-desc">AI生成用例</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">▶️</div>
          <div>
            <div className="stat-num">{s.execTotal}</div>
            <div className="stat-desc">执行任务总数</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div>
            <div className="stat-num">{s.passRate}</div>
            <div className="stat-desc">用例通过率</div>
          </div>
        </div>
      </div>

      <div className="grid-two">
        <div className="panel">
          <h3>系统告警提示</h3>
          {data.alerts.map((a, i) => (
            <div key={i} className="tag" style={{ display: 'block', textAlign: 'left', margin: '6px 0' }}>
              {a}
            </div>
          ))}
        </div>
        <div className="panel">
          <h3>最近执行任务</h3>
          <table>
            <thead>
              <tr>
                <th>任务ID</th>
                <th>执行环境</th>
                <th>执行时间</th>
                <th>通过率</th>
              </tr>
            </thead>
            <tbody>
              {data.recentExecutions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty">
                    暂无执行任务
                  </td>
                </tr>
              ) : (
                data.recentExecutions.map((e) => (
                  <tr key={e.taskId}>
                    <td>{e.taskId}</td>
                    <td>{e.env}</td>
                    <td>{e.execTime}</td>
                    <td>{e.rate}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h3>最近日志</h3>
        <table>
          <thead>
            <tr>
              <th>日志类型</th>
              <th>时间</th>
              <th>简要描述</th>
            </tr>
          </thead>
          <tbody>
            {data.recentLogs.length === 0 ? (
              <tr>
                <td colSpan={3} className="empty">
                  暂无日志
                </td>
              </tr>
            ) : (
              data.recentLogs.map((l, i) => (
                <tr key={i}>
                  <td>{l.type}</td>
                  <td>{l.time}</td>
                  <td>{l.description}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h3>快捷入口</h3>
        <div className="action-bar">
          <Link to="/prd" className="btn btn-cyan">
            上传新版本PRD
          </Link>
          <Link to="/execution" className="btn btn-blue">
            新建自动化执行任务
          </Link>
          <Link to="/cases" className="btn btn-gray">
            测试用例管理
          </Link>
          <Link to="/reports" className="btn btn-gray">
            查看测试报告
          </Link>
        </div>
      </div>
    </>
  );
}
