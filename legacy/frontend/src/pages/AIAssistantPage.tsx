import React, { useState } from 'react';
import { Sparkles, Send, Bot, User as UserIcon, Building2, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { useProject } from '../context/ProjectContext';

export const AIAssistantPage: React.FC = () => {
  const { selectedProject, projects, selectProject } = useProject();
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; source?: string }>>([
    {
      sender: 'ai',
      text: `Hello! I am NIRMAN AI, your specialized Indian Construction Management Assistant. 
I have direct, read-only access to your verified project database, budgets, supplier bills, labour muster rolls, and daily site supervisor logs. 
How can I assist you with project analytics, budget overruns, or engineering estimates today?`,
    },
  ]);

  const quickPrompts = [
    'Analyze budget overruns and cost health for this project.',
    'Summarize recent daily site supervisor logs and delays.',
    'Check material inventory and low-stock alerts.',
    'Audit pending purchase orders and supplier bills.',
  ];

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || prompt;
    if (!textToSend.trim() || isLoading) return;

    const userMsg = { sender: 'user' as const, text: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setIsLoading(true);

    try {
      const res = await api.queryAI(textToSend, selectedProject?.id);
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: res.response, source: res.source },
      ]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: `⚠️ Error processing query: ${e.message || 'Unable to fetch project context.'}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto h-[calc(100vh-6rem)] flex flex-col">
      {/* Title & Context Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand-600" />
            AI Construction Assistant
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Grounded strictly in verified database transactions • Deterministic civil arithmetic
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Project Context:</span>
          <select
            value={selectedProject?.id || ''}
            onChange={(e) => {
              const val = e.target.value;
              selectProject(val ? parseInt(val) : null);
            }}
            className="text-xs px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
          >
            <option value="">🌐 Entire Business Portfolio</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.project_code} - {p.name.split('—')[0]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Chat Messages Container */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-y-auto space-y-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                m.sender === 'user'
                  ? 'bg-navy-950 text-white'
                  : 'bg-gradient-to-tr from-brand-600 to-brand-500 text-white shadow-sm'
              }`}
            >
              {m.sender === 'user' ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div
              className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed whitespace-pre-line ${
                m.sender === 'user'
                  ? 'bg-navy-950 text-white font-medium rounded-tr-none'
                  : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-none shadow-xs'
              }`}
            >
              {m.text}
              {m.source && (
                <div className="mt-2 pt-2 border-t border-slate-200/60 text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  Verified from live PostgreSQL / SQLite ground-truth database
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-brand-500/20 text-brand-600 flex items-center justify-center animate-pulse">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 font-semibold flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
              Querying database records and performing deterministic calculations...
            </div>
          </div>
        )}
      </div>

      {/* Suggested Quick Prompts */}
      <div className="shrink-0 flex items-center gap-2 overflow-x-auto pb-1">
        {quickPrompts.map((qp, i) => (
          <button
            key={i}
            onClick={() => handleSend(qp)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-brand-500 hover:bg-brand-50/40 text-slate-600 hover:text-brand-700 text-xs font-medium whitespace-nowrap transition shadow-xs"
          >
            💡 {qp}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <div className="shrink-0 bg-white p-2.5 rounded-2xl border border-slate-300 shadow-sm flex items-center gap-2">
        <input
          type="text"
          placeholder={`Ask about ${selectedProject ? selectedProject.name : 'all projects'} costs, labour, materials or reports...`}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          className="flex-1 text-xs px-3 py-2 border-none focus:outline-none"
        />
        <button
          onClick={() => handleSend()}
          disabled={isLoading || !prompt.trim()}
          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 disabled:opacity-40"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
