import { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { ChatMessageRecord } from '@shared/types';

const CHIPS = [
  'What should I work on this week?',
  'Explain my biggest target skill gap',
  'How should I adjust my plan if I only have 5 hours/week?',
  'Do you have enough info about my background?',
];

export function ChatPage() {
  const { workspace, refreshWorkspace, pushToast } = useApp();
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [summary, setSummary] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    void api.getChat().then((res) => {
      setMessages(res.thread.messages);
      setSummary(res.thread.summary);
    });
  }, []);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput('');
    try {
      const res = await api.sendChat(trimmed);
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      await refreshWorkspace();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <SectionHeader
        eyebrow="Context-Grounded Career Coach"
        title="AI Career Coach"
        accentWord="Coach"
        subtitle="Reads only compact relevant context (target role, evidence coverage, active roadmap & weekly tasks) — persists across sessions."
        rightSlot={
          workspace && (
            <span className="font-mono-code text-xs rounded-full bg-white border border-[#DDD3C3] px-3 py-1">
              AI quota left today: {workspace.aiQuota.remainingRequestsToday}/{workspace.aiQuota.userRequestsDailyLimit}
            </span>
          )
        }
      />

      {summary && (
        <div className="rounded-2xl bg-[#F2ECE2] border border-[#E5DCCD] px-4 py-2.5 text-xs text-[#4E546C]">
          <strong>Rolling Thread Summary:</strong> {summary}
        </div>
      )}

      <Card clay className="flex flex-col min-h-[460px] max-h-[65vh]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 pb-4">
          {messages.length === 0 && (
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DCCD] p-5 text-sm text-[#4E546C] flex items-start gap-3">
              <MessageSquare className="h-5 w-5 text-[#0F766E] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1A1D2E]">Ask grounded questions about your career plan</p>
                <p className="text-xs mt-1">
                  Try “What should I work on this week?” — I will inspect your actual saved roadmap tasks and hours rather than guessing.
                </p>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl p-4 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#1D4E68] text-white ml-8 sm:ml-20'
                  : 'bg-[#FAF7F2] border border-[#E5DCCD] mr-4 sm:mr-14 space-y-2'
              }`}
            >
              <p className="whitespace-pre-line">{m.content}</p>
              {m.role === 'assistant' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {m.provenance && <ProvenanceBadge provenance={m.provenance} compact />}
                  {m.contextUsed && m.contextUsed.length > 0 && (
                    <span className="text-[11px] text-[#666D86]">Context used: {m.contextUsed.join(' · ')}</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#E5DCCD] space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => send(c)}
                className="rounded-full bg-[#F3EDE3] hover:bg-[#E7DDD0] px-3 py-1 text-xs font-medium text-[#1A1D2E] cursor-pointer"
              >
                {c}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your weekly roadmap, gaps, or projects..."
              aria-label="Chat message"
              className="flex-1 rounded-full border border-[#DDD3C3] bg-[#FAF7F2] px-4 py-2.5 text-sm"
            />
            <PillButton type="submit" loading={sending} disabled={!input.trim()}>
              <Send className="h-4 w-4" /> Send
            </PillButton>
          </form>
        </div>
      </Card>
    </div>
  );
}
