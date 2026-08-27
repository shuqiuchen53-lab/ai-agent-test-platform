import { useEffect, useState } from 'react';
import { api } from '../api';

interface PlatformCred {
  name: string;
  url: string;
  account: string;
  password: string;
}
interface EnvItem {
  name: string;
  platforms: PlatformCred[];
}
interface KV {
  key: string;
  value: string;
}
interface EnvConfig {
  environments: EnvItem[];
  globalVars: KV[];
  envVars: KV[];
}

const empty: EnvConfig = { environments: [], globalVars: [], envVars: [] };

export default function EnvConfig() {
  const [cfg, setCfg] = useState<EnvConfig>(empty);
  const [tab, setTab] = useState<'credentials' | 'global' | 'env'>('credentials');
  const [envIdx, setEnvIdx] = useState(0);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [checkResults, setCheckResults] = useState<{ env: string; platform: string; ok: boolean; message: string }[] | null>(null);

  useEffect(() => {
    api
      .get<{ envConfig: EnvConfig }>('/settings')
      .then((r) => setCfg(r.envConfig || empty))
      .catch((e) => setErr(e.message));
  }, []);

  const env = cfg.environments[envIdx];

  function patchEnv(fn: (c: EnvConfig) => EnvConfig) {
    setCfg((c) => fn(c));
  }

  function setPlatform(envName: string, pIdx: number, field: keyof PlatformCred, value: string) {
    patchEnv((c) => ({
      ...c,
      environments: c.environments.map((e) =>
        e.name === envName
          ? { ...e, platforms: e.platforms.map((p, i) => (i === pIdx ? { ...p, [field]: value } : p)) }
          : e,
      ),
    }));
  }

  async function save() {
    setErr('');
    try {
      await api.put('/settings/env', { envConfig: cfg });
      setNotice('环境与变量配置已保存');
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function check() {
    setErr('');
    setCheckResults(null);
    try {
      const r = await api.post<{ results: { env: string; platform: string; ok: boolean; message: string }[] }>('/settings/check');
      setCheckResults(r.results);
      setNotice(`已完成 ${r.results.length} 个端点的连通性校验`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function updateKV(list: KV[], setList: (l: KV[]) => void, idx: number, field: 'key' | 'value', v: string) {
    setList(list.map((x, i) => (i === idx ? { ...x, [field]: v } : x)));
  }

  return (
    <>
      <div className="panel">
        <h3>环境&变量配置</h3>
        <div className="tabs" style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {[
            ['credentials', '多环境凭证配置'],
            ['global', '全局变量'],
            ['env', '环境变量'],
          ].map(([k, label]) => (
            <div
              key={k}
              className={'tab-item' + (tab === k ? ' active' : '')}
              style={{ padding: '7px 14px', background: tab === k ? '#2563EB' : '#273B68', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}
              onClick={() => setTab(k as typeof tab)}
            >
              {label}
            </div>
          ))}
        </div>
        {err && <div className="alert alert-err">{err}</div>}
        {notice && <div className="alert alert-info">{notice}</div>}

        {tab === 'credentials' && (
          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="row" style={{ maxWidth: 260, marginBottom: 8 }}>
              <div className="input-item">
                <label>当前编辑环境</label>
                <select value={envIdx} onChange={(e) => setEnvIdx(Number(e.target.value))}>
                  {cfg.environments.map((e, i) => (
                    <option key={e.name} value={i}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {env &&
              env.platforms.map((p, i) => (
                <div key={p.name} className="sub-platform-block" style={{ border: '1px solid #334874', padding: 12, borderRadius: 8, margin: '10px 0', background: '#23375f' }}>
                  <h4 style={{ marginBottom: 8 }}>{['①', '②', '③', '④', '⑤'][i] || i + 1} {p.name}</h4>
                  <div className="input-item">
                    <label>URL</label>
                    <input value={p.url} onChange={(e) => setPlatform(env.name, i, 'url', e.target.value)} placeholder="{{$env.xxx_url}}" />
                  </div>
                  <div className="row">
                    <div className="input-item">
                      <label>登录账号</label>
                      <input value={p.account} onChange={(e) => setPlatform(env.name, i, 'account', e.target.value)} />
                    </div>
                    <div className="input-item">
                      <label>登录密码（安全托管，不送入大模型）</label>
                      <input type="password" value={p.password} onChange={(e) => setPlatform(env.name, i, 'password', e.target.value)} placeholder="••••••" />
                    </div>
                  </div>
                </div>
              ))}
            <div className="action-bar">
              <button className="btn btn-blue" onClick={save}>
                保存当前环境全部子平台配置
              </button>
              <button className="btn btn-cyan" onClick={check}>
                批量校验全部子平台连通性
              </button>
            </div>
            {checkResults && (
              <div className="panel" style={{ marginTop: 10, marginBottom: 0 }}>
                <h3>连通性校验结果</h3>
                <table>
                  <thead>
                    <tr>
                      <th>环境</th>
                      <th>平台端</th>
                      <th>结果</th>
                      <th>说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checkResults.map((r, i) => (
                      <tr key={i}>
                        <td>{r.env}</td>
                        <td>{r.platform}</td>
                        <td>{r.ok ? <span className="tag tag-pass">✅连通</span> : <span className="tag tag-fail">❌失败</span>}</td>
                        <td>{r.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'global' && (
          <div className="panel" style={{ marginBottom: 0 }}>
            <h3>
              全局变量
              <button
                className="btn btn-cyan btn-sm"
                onClick={() => patchEnv((c) => ({ ...c, globalVars: [...c.globalVars, { key: '', value: '' }] }))}
              >
                ➕新增
              </button>
            </h3>
            {cfg.globalVars.map((v, i) => (
              <div className="row" key={i}>
                <div className="input-item">
                  <label>变量名</label>
                  <input value={v.key} onChange={(e) => updateKV(cfg.globalVars, (l) => patchEnv((c) => ({ ...c, globalVars: l })), i, 'key', e.target.value)} placeholder="{{$global.xxx}}" />
                </div>
                <div className="input-item">
                  <label>变量值</label>
                  <input value={v.value} onChange={(e) => updateKV(cfg.globalVars, (l) => patchEnv((c) => ({ ...c, globalVars: l })), i, 'value', e.target.value)} />
                </div>
              </div>
            ))}
            <button className="btn btn-blue" onClick={save}>
              保存全局变量
            </button>
          </div>
        )}

        {tab === 'env' && (
          <div className="panel" style={{ marginBottom: 0 }}>
            <h3>
              环境变量
              <button
                className="btn btn-cyan btn-sm"
                onClick={() => patchEnv((c) => ({ ...c, envVars: [...c.envVars, { key: '', value: '' }] }))}
              >
                ➕新增
              </button>
            </h3>
            {cfg.envVars.map((v, i) => (
              <div className="row" key={i}>
                <div className="input-item">
                  <label>变量名</label>
                  <input value={v.key} onChange={(e) => updateKV(cfg.envVars, (l) => patchEnv((c) => ({ ...c, envVars: l })), i, 'key', e.target.value)} placeholder="{{$env.xxx}}" />
                </div>
                <div className="input-item">
                  <label>变量值</label>
                  <input value={v.value} onChange={(e) => updateKV(cfg.envVars, (l) => patchEnv((c) => ({ ...c, envVars: l })), i, 'value', e.target.value)} />
                </div>
              </div>
            ))}
            <button className="btn btn-blue" onClick={save}>
              保存环境变量
            </button>
          </div>
        )}
      </div>

      <div className="panel">
        <h3>变量语法说明</h3>
        <div className="tag">{"{{$env.xxx}}"}</div>
        <div className="tag">{"{{$global.xxx}}"}</div>
        <div className="tag">✅登录成功自动回填各个子平台 token 到对应环境变量</div>
        <div className="tag">🔒账号密码安全托管，不会送入大模型上下文</div>
      </div>
    </>
  );
}
