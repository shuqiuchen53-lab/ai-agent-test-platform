import { useRef, useState } from 'react';
import { api } from '../api';

interface Msg {
  role: 'user' | 'ai';
  content: string;
}

export default function XiaoDing() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  async function send() {
    const q = input.trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setInput('');
    setBusy(true);
    try {
      const r = await api.post<{ answer: string; sources: { prdId: string; module: string }[] }>(
        '/assistant/chat',
        { question: q },
      );
      let text = r.answer;
      if (r.sources.length) {
        text += `\n\n📎 相关文档：${r.sources.map((s) => `${s.prdId} ${s.module}`).join('、')}`;
      }
      setMsgs((m) => [...m, { role: 'ai', content: text }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'ai', content: `出错了：${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
    setTimeout(() => bodyRef.current?.scrollTo(0, bodyRef.current.scrollHeight), 50);
  }

  return (
    <>
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 80 }}>
        <button
          onClick={() => setOpen((o) => !o)}
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: '#22D3EE',
            color: '#000',
            fontWeight: 'bold',
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          技术小丁
        </button>
      </div>
      {open && (
        <div
          style={{
            position: 'fixed',
            bottom: 90,
            right: 24,
            width: 420,
            height: 500,
            background: '#162447',
            borderRadius: 10,
            zIndex: 85,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ padding: '12px 16px', background: '#1E3A64', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>🤖技术小丁 AI助手（可加载RAG知识库）</span>
            <span onClick={() => setOpen(false)} style={{ cursor: 'pointer' }}>
              ✕
            </span>
          </div>
          <div ref={bodyRef} style={{ flex: 1, padding: 12, overflow: 'auto' }}>
            {msgs.length === 0 && (
              <div style={{ opacity: 0.7, fontSize: 13 }}>
                你可以提问：
                <br />• 查询历史PRD需求差异
                <br />• 辅助补全多子平台测试用例前置条件
                <br />• 排查Agent执行报错日志
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'chat-row-user' : 'chat-row-ai'} style={{ whiteSpace: 'pre-wrap' }}>
                {m.role === 'user' ? `我：${m.content}` : m.content}
              </div>
            ))}
          </div>
          <div style={{ padding: 10, borderTop: '1px solid #273b68', display: 'flex', gap: 8 }}>
            <input
              placeholder="输入你的问题"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') send();
              }}
            />
            <button className="btn btn-cyan" onClick={send} disabled={busy}>
              发送
            </button>
          </div>
        </div>
      )}
    </>
  );
}
