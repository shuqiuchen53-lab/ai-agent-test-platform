import { useEffect, useState } from 'react';
import Modal from '../components/Modal';
import { api, downloadFile } from '../api';
import type { Report } from '../types';

export default function Reports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [detail, setDetail] = useState<Report | null>(null);
  const [err, setErr] = useState('');

  function load() {
    api
      .get<{ reports: Report[] }>('/reports')
      .then((r) => setReports(r.reports))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function openDetail(id: number) {
    const r = await api.get<{ report: Report }>(`/reports/${id}`);
    setDetail(r.report);
  }

  function exportHtml(id: number, taskId: string) {
    downloadFile(`/reports/${id}/export`, `${taskId}_测试报告.html`).catch((e) => setErr(e.message));
  }

  return (
    <div className="panel">
      <h3>测试报告列表</h3>
      {err && <div className="alert alert-err">{err}</div>}
      <table>
        <thead>
          <tr>
            <th>任务ID</th>
            <th>执行环境</th>
            <th>执行时间</th>
            <th>用例总数</th>
            <th>通过</th>
            <th>失败</th>
            <th>跳过</th>
            <th>通过率</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {reports.length === 0 ? (
            <tr>
              <td colSpan={9} className="empty">
                暂无报告，请先到「自动化执行」页启动任务
              </td>
            </tr>
          ) : (
            reports.map((r) => (
              <tr key={r.id}>
                <td>{r.taskId}</td>
                <td>{r.env}</td>
                <td>{r.execTime}</td>
                <td>{r.total}</td>
                <td>{r.pass}</td>
                <td>{r.fail}</td>
                <td>{r.skip}</td>
                <td>{r.rate}</td>
                <td>
                  <button className="btn btn-blue btn-sm" onClick={() => openDetail(r.id)}>
                    查看报告
                  </button>{' '}
                  <button className="btn btn-success btn-sm" onClick={() => exportHtml(r.id, r.taskId)}>
                    导出HTML
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {detail && (
        <Modal
          title={`测试报告详情 - ${detail.taskId}`}
          onClose={() => setDetail(null)}
          size="xl"
          footer={
            <>
              <button className="btn btn-success" onClick={() => exportHtml(detail.id, detail.taskId)}>
                📥导出HTML测试报告
              </button>
              <button className="btn btn-gray" onClick={() => setDetail(null)}>
                关闭
              </button>
            </>
          }
        >
          <div className="action-bar">
            <div className="report-stat-item">用例总数：{detail.total}</div>
            <div className="report-stat-item">✅通过：{detail.pass}</div>
            <div className="report-stat-item">❌失败：{detail.fail}</div>
            <div className="report-stat-item">⚠️跳过：{detail.skip}</div>
            <div className="report-stat-item">通过率：{detail.rate}</div>
          </div>
          <div className="row">
            <div className="input-item">
              <label>执行环境</label>
              <input value={detail.env} readOnly />
            </div>
            <div className="input-item">
              <label>执行起止时间</label>
              <input value={`${detail.startTime} ~ ${detail.endTime}`} readOnly />
            </div>
          </div>
          <h4 style={{ margin: '12px 0' }}>用例执行明细</h4>
          <div style={{ maxHeight: 300, overflow: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>用例ID</th>
                  <th>用例名称</th>
                  <th>归属端</th>
                  <th>执行结果</th>
                  <th>执行日志</th>
                </tr>
              </thead>
              <tbody>
                {detail.cases.map((c, i) => (
                  <tr key={i}>
                    <td>{c.caseId}</td>
                    <td>{c.name}</td>
                    <td>{c.platform}</td>
                    <td>
                      {c.result === 'pass' ? (
                        <span className="tag tag-pass">✅通过</span>
                      ) : c.result === 'fail' ? (
                        <span className="tag tag-fail">❌失败</span>
                      ) : (
                        <span className="tag tag-skip">⚠️跳过</span>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>{c.log}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel" style={{ marginTop: 12, marginBottom: 0 }}>
            <h4>失败用例日志信息</h4>
            <div style={{ background: '#0F172A', padding: 10, minHeight: 80, fontFamily: 'Consolas, monospace', fontSize: 12, whiteSpace: 'pre-wrap', borderRadius: 6 }}>
              {detail.failLog}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
