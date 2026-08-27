import { useEffect, useState } from 'react';
import Modal from '../components/Modal';
import { api, ROLE_MAP } from '../api';
import { useAuth } from '../auth';
import type { User } from '../types';

const empty = { username: '', realname: '', role: 'tester', status: 'enable', password: '' };

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  function load() {
    api
      .get<{ users: User[] }>('/users')
      .then((r) => setUsers(r.users))
      .catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  function openAdd() {
    setEditing(null);
    setForm(empty);
    setShow(true);
  }

  function openEdit(u: User) {
    setEditing(u);
    setForm({ username: u.username, realname: u.realname, role: u.role, status: u.status, password: '' });
    setShow(true);
  }

  async function save() {
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, { realname: form.realname, role: form.role, status: form.status });
      } else {
        if (!form.username || !form.password) {
          setErr('用户名和初始密码必填');
          return;
        }
        await api.post('/users', form);
      }
      setShow(false);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function resetPwd(u: User) {
    try {
      const r = await api.post<{ tempPassword: string }>(`/users/${u.id}/reset-password`);
      setNotice(`账号 ${u.username} 密码已重置，临时密码：${r.tempPassword}`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function del(u: User) {
    if (!window.confirm(`确认删除账号 ${u.username}？`)) return;
    try {
      await api.del(`/users/${u.id}`);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="panel">
      <h3>
        平台账号管理
        {me?.role === 'admin' && (
          <button className="btn btn-cyan" onClick={openAdd}>
            ➕新增账号
          </button>
        )}
      </h3>
      {err && <div className="alert alert-err">{err}</div>}
      {notice && <div className="alert alert-info">{notice}</div>}
      <table>
        <thead>
          <tr>
            <th>账号ID</th>
            <th>登录用户名</th>
            <th>真实姓名</th>
            <th>角色权限</th>
            <th>账号状态</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.id}</td>
              <td>{u.username}</td>
              <td>{u.realname}</td>
              <td>{ROLE_MAP[u.role]}</td>
              <td>{u.status === 'enable' ? '✅启用' : '❌禁用'}</td>
              <td>{u.createdAt}</td>
              <td>
                {me?.role === 'admin' && (
                  <>
                    <button className="btn btn-blue btn-sm" onClick={() => openEdit(u)}>
                      编辑
                    </button>{' '}
                    <button className="btn btn-gray btn-sm" onClick={() => resetPwd(u)}>
                      重置密码
                    </button>{' '}
                    <button className="btn btn-danger btn-sm" onClick={() => del(u)}>
                      删除
                    </button>
                  </>
                )}
                {me?.role !== 'admin' && <span className="muted">只读</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {show && (
        <Modal
          title={editing ? '编辑账号' : '新增平台账号'}
          onClose={() => setShow(false)}
          size="sm"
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
            <label>登录用户名</label>
            <input value={form.username} disabled={!!editing} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div className="input-item">
            <label>真实姓名</label>
            <input value={form.realname} onChange={(e) => setForm({ ...form, realname: e.target.value })} />
          </div>
          <div className="input-item">
            <label>角色权限</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">超级管理员</option>
              <option value="tester">测试工程师</option>
              <option value="product">产品人员</option>
              <option value="viewer">只读查看</option>
            </select>
          </div>
          <div className="input-item">
            <label>账号状态</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="enable">启用</option>
              <option value="disable">禁用</option>
            </select>
          </div>
          {!editing && (
            <div className="input-item">
              <label>初始密码</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
