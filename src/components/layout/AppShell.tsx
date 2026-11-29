import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ClipboardCheck,
  Compass,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Mic,
  Send,
  Settings,
  Sparkles,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import { PathfinderLogoMark } from '../ui/Illustrations';
import { ProvenanceBadge } from '../ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { ChatMessageRecord } from '@shared/types';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/target-lab', label: 'Target Lab', icon: Target, badge: 'Hero' },
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/roadmap', label: 'Roadmap', icon: MapIcon },
  { to: '/assessment', label: 'Assessments', icon: ClipboardCheck },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/portfolio', label: 'Portfolio', icon: UserCheck },
  { to: '/interview', label: 'Interview Prep', icon: Mic },
  { to: '/opportunities', label: 'Opportunities', icon: Briefcase },
  { to: '/chat', label: 'AI Coach', icon: MessageSquare },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

const QUICK_CHIPS = [
  'What should I work on this week?',
  'Explain my top skill gap',
  'Adjust my roadmap hours',
  'Review my portfolio readiness',
];

export function AppShell({ children }: { children: ReactNode }) {
  const { workspace, health, logout, pushToast, refreshWorkspace } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMsgs, setDrawerMsgs] = useState<ChatMessageRecord[]>([]);
  const [drawerInput, setDrawerInput] = useState('');
  const [drawerSending, setDrawerSending] = useState(false);

  const journey = workspace?.profile.journeyMode || 'advance';
  const activeAccent = journey === 'discover' ? 'bg-[#FFF1E8] text-[#C04A28] border-[#F8CDB8]' : 'bg-[#E9F5F4] text-[#0F766E] border-[#B6E2DD]';

  async function openDrawer() {
    setDrawerOpen(true);
    try {
      const res = await api.getChat();
      setDrawerMsgs(res.thread.messages);
    } catch {
      // ignore
    }
  }

  async function sendDrawerMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || drawerSending) return;
    setDrawerSending(true);
    setDrawerInput('');
    try {
      const res = await api.sendChat(trimmed);
      setDrawerMsgs((prev) => [...prev, res.userMessage, res.assistantMessage]);
      await refreshWorkspace();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Chat error');
    } finally {
      setDrawerSending(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] text-[#1A1D2E]">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className="hidden md:flex md:flex-col md:w-64 md:shrink-0 border-r border-[#E5DCCD] bg-[#FFFDF9] px-4 py-5 sticky top-0 h-screen"
      >
        <div className="flex items-center justify-between px-2 mb-5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <PathfinderLogoMark className="w-8 h-8" />
            <div>
              <span className="font-display text-lg font-bold tracking-tight block leading-none">PATHFINDER</span>
              <span className="text-[11px] text-[#666D86]">Evidence-backed clarity</span>
            </div>
          </button>
        </div>

        {/* Journey Pill */}
        {workspace && (
          <div className={`mx-1 mb-4 rounded-2xl border px-3 py-2 text-xs ${activeAccent}`}>
            <div className="flex items-center justify-between font-semibold">
              <span>{journey === 'discover' ? 'Sunrise · Discover' : 'Indigo · Advance'}</span>
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="underline opacity-85 hover:opacity-100 cursor-pointer"
              >
                Edit
              </button>
            </div>
            <p className="text-[11px] opacity-85 mt-0.5 truncate">{workspace.profile.fullName || workspace.profile.email}</p>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto space-y-1 pr-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? journey === 'discover'
                      ? 'bg-[#FFF1E8] text-[#B84320] font-semibold'
                      : 'bg-[#E9F5F4] text-[#0F766E] font-semibold'
                    : 'text-[#4E546C] hover:bg-[#F3EDE3] hover:text-[#1A1D2E]'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {badge && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#1A1D2E] text-white">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="pt-3 border-t border-[#E5DCCD] space-y-2 text-xs">
          {workspace && (
            <div className="px-2 py-1.5 rounded-xl bg-[#F5EFE6] text-[#4E546C]">
              <div className="flex items-center justify-between">
                <span>AI Quota Today</span>
                <span className="font-mono-code font-semibold text-[#1A1D2E]">
                  {workspace.aiQuota.remainingRequestsToday}/{workspace.aiQuota.userRequestsDailyLimit}
                </span>
              </div>
              <div className="text-[11px] mt-0.5 flex items-center justify-between">
                <span>{workspace.aiQuota.aiEnabled ? `Groq Active` : 'Rule-based Fallback'}</span>
                <span>{health?.storageMode === 'supabase' ? 'Cloud DB' : 'Local DB'}</span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              navigate('/auth', { replace: true });
              logout();
            }}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#4E546C] hover:bg-[#FDECEC] hover:text-[#B91C1C] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Frosted Top Header */}
        <header className="sticky top-0 z-30 dp-glass border-b border-[#E5DCCD] px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="md:hidden flex items-center gap-2 cursor-pointer"
              aria-label="PATHFINDER Home"
            >
              <PathfinderLogoMark className="w-7 h-7" />
              <span className="font-display font-bold text-base">PATHFINDER</span>
            </button>
            {workspace?.profile.isDemoAccount && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF4E2] border border-[#F7D79A] px-3 py-1 text-xs font-semibold text-[#9A4707] truncate">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Sample Persona Mode — Demo data disclosed
              </span>
            )}
            {workspace && !workspace.aiQuota.aiEnabled && (
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-3 py-1 text-xs font-medium text-[#334155]">
                Rule-based Fallback Mode (AI off)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {location.pathname !== '/chat' && (
              <button
                type="button"
                onClick={openDrawer}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DDD3C3] hover:bg-[#F5EFE6] px-3.5 py-1.5 text-xs font-semibold text-[#1A1D2E] shadow-xs cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>Coach</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 dp-glass border-t border-[#E5DCCD] flex items-center justify-around py-2 px-1"
      >
        {[
          { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
          { to: '/target-lab', label: 'Target Lab', icon: Target },
          { to: '/roadmap', label: 'Roadmap', icon: MapIcon },
          { to: '/discover', label: 'Discover', icon: Compass },
          { to: '/chat', label: 'Coach', icon: MessageSquare },
        ].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] font-medium ${
                isActive ? 'text-[#0F766E] font-bold' : 'text-[#4E546C]'
              }`
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Docked AI Coach Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Docked Career Coach"
        >
          <div className="w-full max-w-md bg-[#FAF7F2] h-full border-l border-[#E5DCCD] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[#E5DCCD] bg-white flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-base">PATHFINDER Career Coach</h2>
                <p className="text-xs text-[#4E546C]">Reads your saved profile, gaps & active roadmap</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close coach drawer"
                className="p-1.5 rounded-full hover:bg-[#F3EDE3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {drawerMsgs.length === 0 && (
                <p className="text-sm text-[#4E546C] bg-white rounded-2xl p-4 border border-[#E5DCCD]">
                  Ask about your weekly roadmap tasks, missing evidence, or how to adjust your hours.
                </p>
              )}
              {drawerMsgs.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl p-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#1D4E68] text-white ml-8'
                      : 'bg-white border border-[#E5DCCD] mr-4 space-y-2'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.content}</p>
                  {m.provenance && <ProvenanceBadge provenance={m.provenance} compact />}
                </div>
              ))}
            </div>

            <div className="p-3 border-t border-[#E5DCCD] bg-white space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => sendDrawerMessage(chip)}
                    className="text-[11px] rounded-full bg-[#F3EDE3] hover:bg-[#E7DEC9] px-2.5 py-1 font-medium text-[#1A1D2E] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendDrawerMessage(drawerInput);
                }}
                className="flex gap-2"
              >
                <input
                  value={drawerInput}
                  onChange={(e) => setDrawerInput(e.target.value)}
                  placeholder="Ask about this week's tasks..."
                  aria-label="Coach message input"
                  className="flex-1 rounded-full border border-[#DDD3C3] px-4 py-2 text-sm bg-[#FAF7F2]"
                />
                <button
                  type="submit"
                  disabled={drawerSending || !drawerInput.trim()}
                  aria-label="Send message"
                  className="rounded-full bg-[#1D4E68] text-white px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
