import React, { useEffect, useRef, useState } from 'react';
import { Send, Plus, Trash2, Copy, RotateCcw, Check, Bot, User, MessageSquare } from 'lucide-react';
import { apiPost } from '../api/client';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
}

const STORAGE_KEY = 'esg_copilot_conversations_v1';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-xs">{part.slice(1, -1)}</code>;
    }
    return <span key={i}>{part}</span>;
  });
}

const MarkdownContent: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Table detection
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s\-:|]+\|$/.test(l))
        .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
      if (rows.length > 0) {
        elements.push(
          <div key={`tbl-${i}`} className="my-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
            <table className="w-full text-xs text-left">
              <thead className="bg-emerald-700 text-white">
                <tr>
                  {rows[0].map((cell, ci) => (
                    <th key={ci} className="px-3 py-2 font-semibold whitespace-nowrap">{renderInline(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-900">
                {rows.slice(1).map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 whitespace-nowrap">{renderInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(<h3 key={i} className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mt-3 mb-1">{renderInline(line.slice(4))}</h3>);
    } else if (line.startsWith('## ')) {
      elements.push(<h2 key={i} className="text-base font-bold text-emerald-800 dark:text-emerald-300 mt-3 mb-1">{renderInline(line.slice(3))}</h2>);
    } else if (line.startsWith('# ')) {
      elements.push(<h1 key={i} className="text-base font-bold mt-3 mb-1">{renderInline(line.slice(2))}</h1>);
    } else if (/^\s*[-*]\s+/.test(line)) {
      elements.push(<li key={i} className="ml-4 list-disc">{renderInline(line.replace(/^\s*[-*]\s+/, ''))}</li>);
    } else if (/^\s*\d+\.\s+/.test(line)) {
      elements.push(<li key={i} className="ml-4 list-decimal">{renderInline(line.replace(/^\s*\d+\.\s+/, ''))}</li>);
    } else if (line.trim() === '') {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(<p key={i}>{renderInline(line)}</p>);
    }
    i++;
  }

  return <div className="space-y-1 text-sm leading-relaxed">{elements}</div>;
};

export const EsgCopilotChat: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return [{ id: 'conv-1', title: 'New Chat', messages: [] }];
  });

  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id || 'conv-1');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeId) || conversations[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // ignore
    }
  }, [conversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, loading]);

  const updateMessages = (convId: string, newMessages: ChatMessage[], newTitle?: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? { ...c, title: newTitle || c.title, messages: newMessages }
          : c
      )
    );
  };

  const sendMessage = async (textToSend?: string, replaceFromIndex?: number) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    const baseMessages =
      replaceFromIndex !== undefined
        ? activeConv.messages.slice(0, replaceFromIndex)
        : activeConv.messages;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
    };

    const nextMessages = [...baseMessages, userMsg];
    const title =
      activeConv.title === 'New Chat'
        ? content.slice(0, 32) + (content.length > 32 ? '...' : '')
        : activeConv.title;

    updateMessages(activeConv.id, nextMessages, title);
    if (textToSend === undefined) setInput('');
    setLoading(true);

    try {
      const res = await apiPost<{ reply: string; tools_used?: string[] }>('/api/copilot/chat', {
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
      });
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        toolsUsed: res.tools_used,
      };
      updateMessages(activeConv.id, [...nextMessages, aiMsg], title);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: `Error: ${err instanceof Error ? err.message : 'Unable to reach ESG Copilot service.'}`,
      };
      updateMessages(activeConv.id, [...nextMessages, errMsg], title);
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    const id = `conv-${Date.now()}`;
    setConversations((prev) => [{ id, title: 'New Chat', messages: [] }, ...prev]);
    setActiveId(id);
  };

  const handleClearChat = () => {
    updateMessages(activeConv.id, [], 'New Chat');
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRetry = (index: number) => {
    const prevUser = activeConv.messages
      .slice(0, index)
      .reverse()
      .find((m) => m.role === 'user');
    if (prevUser) {
      const userIdx = activeConv.messages.findIndex((m) => m.id === prevUser.id);
      sendMessage(prevUser.content, userIdx);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-14rem)] min-h-[520px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* History Sidebar */}
      <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/70 dark:bg-slate-950/40">
        <div className="p-3 flex gap-2 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={handleNewChat}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </button>
          <button
            onClick={handleClearChat}
            title="Clear current conversation"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-36 md:max-h-none">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                c.id === activeConv.id
                  ? 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{c.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {activeConv.messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-2 text-slate-500">
              <Bot className="w-10 h-10 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">ESG Copilot</h3>
              <p className="text-xs">
                Ask anything about your company&apos;s carbon footprint, ESG score, machine failures, SHAP explanations, or general sustainability topics.
              </p>
            </div>
          )}

          {activeConv.messages.map((msg, idx) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-emerald-700 text-white whitespace-pre-wrap'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.role === 'assistant' ? <MarkdownContent content={msg.content} /> : msg.content}

                {msg.role === 'assistant' && (
                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-400"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedId === msg.id ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        onClick={() => handleRetry(idx)}
                        className="flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-400"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </button>
                    </div>
                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                        Live data: {Array.from(new Set(msg.toolsUsed)).join(', ')}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 items-center text-xs text-slate-500">
              <div className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <span className="animate-pulse">ESG Copilot is thinking...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Box */}
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message ESG Copilot... (Enter to send, Shift+Enter for new line)"
              className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-40 transition-colors"
              title="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
