import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, Save, Trash2 } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { EvidenceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { EvidenceStatus, SkillLevel } from '@shared/types';

export function SettingsPage() {
  const { workspace, refreshWorkspace, logout, pushToast } = useApp();
  const navigate = useNavigate();

  const profile = workspace?.profile;
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [stageLabel, setStageLabel] = useState(profile?.stageLabel || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [weeklyHours, setWeeklyHours] = useState(profile?.weeklyHours || 8);
  const [timelineWeeks, setTimelineWeeks] = useState(profile?.timelineWeeks || 12);
  const [constraints, setConstraints] = useState(profile?.constraints || '');
  const [journeyMode, setJourneyMode] = useState<'discover' | 'advance'>(profile?.journeyMode || 'advance');
  const [saving, setSaving] = useState(false);

  const [newSkill, setNewSkill] = useState('');
  const [newLevel, setNewLevel] = useState<SkillLevel>('beginner');
  const [newEvidence, setNewEvidence] = useState<EvidenceStatus>('self_reported');

  if (!workspace || !profile) return null;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProfile({
        fullName,
        stageLabel,
        location,
        weeklyHours: Number(weeklyHours),
        timelineWeeks: Number(timelineWeeks),
        constraints,
        journeyMode,
      });
      await refreshWorkspace();
      pushToast('success', 'Profile & preferences saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function addSkill() {
    if (!newSkill.trim()) return;
    await api.upsertSkill({
      name: newSkill.trim(),
      category: 'technical',
      level: newLevel,
      evidenceStatus: newEvidence,
      source: 'Profile settings entry',
      confidence: newEvidence === 'demonstrated' || newEvidence === 'project_supported' ? 0.8 : 0.45,
    });
    setNewSkill('');
    await refreshWorkspace();
    pushToast('success', 'Skill saved.');
  }

  async function exportJson() {
    const data = await api.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pathfinder-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    if (!window.confirm('Permanently delete your account and all saved PATHFINDER records?')) return;
    await api.deleteAccount();
    logout();
    navigate('/');
    pushToast('info', 'Your account and saved data have been deleted.');
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <SectionHeader
        eyebrow="Profile, Evidence & Privacy"
        title="Profile & Settings"
        accentWord="Settings"
        subtitle="Edit your baseline anytime, manage inferred or self-reported skills, inspect AI quota usage, or export/delete all data."
      />

      {/* Profile Form */}
      <Card clay>
        <form onSubmit={saveProfile} className="space-y-4">
          <h2 className="font-display text-lg font-bold">Core Profile & Constraints</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-name" className="block text-xs font-semibold mb-1">
                Full Name
              </label>
              <input
                id="st-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="st-stage" className="block text-xs font-semibold mb-1">
                Stage / Level
              </label>
              <input
                id="st-stage"
                value={stageLabel}
                onChange={(e) => setStageLabel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="st-loc" className="block text-xs font-semibold mb-1">
                Location
              </label>
              <input
                id="st-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="st-journey" className="block text-xs font-semibold mb-1">
                Active Journey Theme
              </label>
              <select
                id="st-journey"
                value={journeyMode}
                onChange={(e) => setJourneyMode(e.target.value as 'discover' | 'advance')}
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              >
                <option value="advance">Advance (Indigo-Teal)</option>
                <option value="discover">Discover (Sunrise)</option>
              </select>
            </div>
            <div>
              <label htmlFor="st-hrs" className="block text-xs font-semibold mb-1">
                Weekly Hours
              </label>
              <input
                id="st-hrs"
                type="number"
                min={1}
                max={60}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="st-weeks" className="block text-xs font-semibold mb-1">
                Timeline (Weeks)
              </label>
              <input
                id="st-weeks"
                type="number"
                min={1}
                max={52}
                value={timelineWeeks}
                onChange={(e) => setTimelineWeeks(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-const" className="block text-xs font-semibold mb-1">
              Constraints
            </label>
            <input
              id="st-const"
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
            />
          </div>

          <div className="flex justify-end">
            <PillButton type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Save Profile Changes
            </PillButton>
          </div>
        </form>
      </Card>

      {/* Skills & Inferred Removal */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-bold">Skills & Evidence Status</h2>
        <div className="grid sm:grid-cols-4 gap-2">
          <input
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder="Add skill name..."
            aria-label="New skill name"
            className="sm:col-span-2 rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
          />
          <select
            value={newLevel}
            onChange={(e) => setNewLevel(e.target.value as SkillLevel)}
            aria-label="New skill level"
            className="rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <select
            value={newEvidence}
            onChange={(e) => setNewEvidence(e.target.value as EvidenceStatus)}
            aria-label="New skill evidence"
            className="rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
          >
            <option value="self_reported">Self-Reported</option>
            <option value="demonstrated">Demonstrated</option>
            <option value="project_supported">Project-Supported</option>
            <option value="not_assessed">Not Assessed</option>
          </select>
        </div>
        <PillButton type="button" size="sm" variant="secondary" onClick={addSkill}>
          <Plus className="h-4 w-4" /> Add Skill
        </PillButton>

        <div className="space-y-2">
          {workspace.skills.map((sk) => (
            <div key={sk.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DCCD] bg-[#FAF7F2] px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="text-sm">{sk.name}</strong>
                <span className="capitalize text-[#4E546C]">({sk.level})</span>
                <EvidenceBadge status={sk.evidenceStatus} />
                <span className="text-[#666D86]">Source: {sk.source}</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.deleteSkill(sk.id);
                  await refreshWorkspace();
                }}
                aria-label={`Remove ${sk.name}`}
                className="text-[#4E546C] hover:text-[#B91C1C] p-1 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* AI Usage & Data Controls */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="space-y-2 text-xs">
          <h2 className="font-display text-lg font-bold">AI Quota & System Transparency</h2>
          <p>
            <strong>AI Mode:</strong>{' '}
            {workspace.aiQuota.aiEnabled
              ? `Active (${workspace.aiQuota.provider} · ${workspace.aiQuota.modelPrimary} / ${workspace.aiQuota.modelFast})`
              : 'Rule-based fallback mode active (AI_ENABLED=false or no API key)'}
          </p>
          <p>
            <strong>Storage Engine:</strong>{' '}
            {workspace.aiQuota.storageMode === 'supabase' ? 'Supabase Postgres (RLS Enforced)' : 'Local SQLite Persistence'}
          </p>
          <p>
            <strong>Daily Requests Used:</strong> {workspace.aiQuota.userRequestsUsedToday} /{' '}
            {workspace.aiQuota.userRequestsDailyLimit}
          </p>
          <p>
            <strong>Daily Tokens Used:</strong> {workspace.aiQuota.userTokensUsedToday} /{' '}
            {workspace.aiQuota.userTokensDailyLimit}
          </p>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold">Data Ownership</h2>
          <p className="text-xs text-[#4E546C]">
            Export a full JSON snapshot of your profile, gaps, roadmaps, and chat history, or permanently erase your account.
          </p>
          <div className="flex flex-wrap gap-2">
            <PillButton type="button" variant="secondary" size="sm" onClick={exportJson}>
              <Download className="h-4 w-4" /> Export All Data (JSON)
            </PillButton>
            <PillButton type="button" variant="danger" size="sm" onClick={deleteAccount}>
              <Trash2 className="h-4 w-4" /> Delete Account
            </PillButton>
          </div>
        </Card>
      </div>
    </div>
  );
}
