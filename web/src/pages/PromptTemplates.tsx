import { useEffect, useState } from 'react';
import Modal from '../components/Modal';
import { api } from '../api';
import type { PromptTemplate } from '../types';

export default function PromptTemplates() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState<PromptTemplate | null>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [err, setErr] = useState('');
  const [constraintsDraft, setConstraintsDraft] = useState('');

  function load() {
    api
      .get<{ templates: PromptTemplate[] }>('/prompt-templates')
      .then((r) => setTemplates(r.templates))
      .catch((e) => setErr(e.message));
  }

  useEffect(() => {
    load();
    api
      .get<{ agentConstraints: string }>('/settings')
      .then((r) => setConstraintsDraft(r.agentConstraints || ''))
      .catch(() => {});
  }, []);

  async function saveConstraints() {
    setErr('');
    try {
      await api.put('/settings/agent-constraints', { content: constraintsDraft });
      window.alert('Agent 全局约束规则已保存，将在自动化执行时生效');
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function openAdd() {
    setEditing(null);
    setName('');
    setContent('');
    setShow(true);
  }

  function openEdit(t: PromptTemplate) {
    setEditing(t);
    setName(t.name);
    setContent(t.content);
    setShow(true);
  }

  async function save() {
    if (!name || !content) {
      setErr('名称和内容必填');
      return;
    }
    try {
      if (editing) await api.put(`/prompt-templates/${editing.id}`, { name, content });
      else await api.post('/prompt-templates', { name, content });
      setShow(false);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function del(t: PromptTemplate) {
    if (!window.confirm(`确认删除模板「${t.name}」？`)) return;
    await api.del(`/prompt-templates/${t.id}`);
    load();
  }

  return (
    <>
      <div className="panel">
        <h3>Agent约束提示词模板（全局执行约束，执行时生效）</h3>
        <textarea rows={8} value={constraintsDraft} onChange={(e) => setConstraintsDraft(e.target.value)} />
        <div style={{ marginTop: 10 }}>
          <button className="btn btn-cyan" onClick={saveConstraints}>
            保存模板
          </button>
        </div>
      </div>

      <div className="panel">
        <h3>
          AI提示词模板（快捷迭代）
          <button className="btn btn-cyan" onClick={openAdd}>
            ➕新增模板
          </button>
        </h3>
        {err && <div className="alert alert-err">{err}</div>}
        <table>
          <thead>
            <tr>
              <th>模板名称</th>
              <th>模板内容</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {templates.length === 0 ? (
              <tr>
                <td colSpan={3} className="empty">
                  暂无模板
                </td>
              </tr>
            ) : (
              templates.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td style={{ fontSize: 12 }}>{t.content}</td>
                  <td>
                    <button className="btn btn-blue btn-sm" onClick={() => openEdit(t)}>
                      编辑
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => del(t)}>
                      删除
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {show && (
        <Modal
          title={editing ? '编辑提示词模板' : '新增提示词模板'}
          onClose={() => setShow(false)}
          footer={
            <>
              <button className="btn btn-gray" onClick={() => setShow(false)}>
                取消
              </button>
              <button className="btn btn-cyan" onClick={save}>
                保存
              </button>
            </>
          }
        >
          <div className="input-item">
            <label>模板名称</label>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="input-item">
            <label>模板内容</label>
            <textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
        </Modal>
      )}
    </>
  );
}
