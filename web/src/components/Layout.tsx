import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth';
import { ROLE_MAP } from '../api';
import XiaoDing from './XiaoDing';

const NAV = [
  { to: '/', label: '📊 首页看板', end: true },
  { to: '/prd', label: '📄 PRD管理' },
  { to: '/rag', label: '📚 历史知识库(RAG)' },
  { to: '/cases', label: '🧪 测试用例管理' },
  { to: '/execution', label: '▶️ 自动化执行' },
  { to: '/reports', label: '📋 测试报告' },
  { to: '/env', label: '⚙️ 环境&变量配置' },
  { to: '/prompts', label: '📝 提示词模板' },
  { to: '/users', label: '👤 账号管理' },
  { to: '/logs', label: '🗒️ 日志中心' },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <>
      <div className="app-wrap">
        <div className="sidebar">
          <div className="sidebar-title">AI+Agent自动化测试平台</div>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
            >
              {n.label}
            </NavLink>
          ))}
        </div>
        <div className="main-container">
          <div className="topbar">
            <div className="topbar-title">AI+Agent 自动化测试平台</div>
            <div className="topbar-user">
              <span>
                {user?.realname || user?.username}（{ROLE_MAP[user?.role || ''] || user?.role}）
              </span>
              <button className="btn btn-gray btn-sm" onClick={logout}>
                退出登录
              </button>
            </div>
          </div>
          <div className="page-content">{children}</div>
          <div className="status-bar">
            <span>RAG已加载 | Token统计 | 多子平台凭证安全托管：账号密码不送入大模型上下文</span>
            <span>AI+Agent自动化测试平台 V1.0</span>
          </div>
        </div>
      </div>
      <XiaoDing />
    </>
  );
}
