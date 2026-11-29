import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Plus, Trash2 } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { EvidenceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { EvidenceStatus, SkillLevel } from '@shared/types';

const STEPS = [
  {
    title: 'Journey & Current Stage',
    whyWeAsk: 'Why we ask: Tailors explanations and realistic pacing to whether you are exploring options (Class 12 / UG) or targeting a job.',
  },
  {
    title: 'Education & Coursework',
    whyWeAsk: 'Why we ask: Lets us connect your existing coursework or stream to relevant roles without repeating basics.',
  },
  {
    title: 'Current Skills & Evidence',
    whyWeAsk: 'Why we ask: Distinguishes self-reported or hobby-inferred skills from assessed or project-backed proof.',
  },
  {
    title: 'Weekly Time, Budget & Constraints',
    whyWeAsk: 'Why we ask: Keeps your roadmap strictly within your real weekly hours and ₹0 free-resource budget.',
  },
];

export function OnboardingPage() {
  const { workspace, refreshWorkspace, pushToast } = useApp();
  const navigate = useNavigate();

  const profile = workspace?.profile;
  const [step, setStep] = useState(profile?.onboardingStep ? Math.min(3, profile.onboardingStep) : 0);
  const [saving, setSaving] = useState(false);

  // Step 1
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [journeyMode, setJourneyMode] = useState<'discover' | 'advance'>(profile?.journeyMode || 'advance');
  const [stageLabel, setStageLabel] = useState(profile?.stageLabel || 'Undergraduate (Year 2–4)');
  const [location, setLocation] = useState(profile?.location || '');
  const [longTermGoal, setLongTermGoal] = useState(profile?.longTermGoal || '');

  // Step 2 (Education)
  const [edLevel, setEdLevel] = useState('Undergraduate');
  const [edDegree, setEdDegree] = useState('');
  const [edStream, setEdStream] = useState('');
  const [edCoursework, setEdCoursework] = useState('');

  // Step 3 (Skill entry)
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('beginner');
  const [skillEvidence, setSkillEvidence] = useState<EvidenceStatus>('self_reported');

  // Step 4 (Constraints)
  const [weeklyHours, setWeeklyHours] = useState(profile?.weeklyHours || 8);
  const [timelineWeeks, setTimelineWeeks] = useState(profile?.timelineWeeks || 12);
  const [budgetPreference, setBudgetPreference] = useState<'free_only' | 'low_cost' | 'flexible'>(
    profile?.budgetPreference || 'free_only',
  );
  const [constraints, setConstraints] = useState(profile?.constraints || '');
  const [hobbiesText, setHobbiesText] = useState((profile?.hobbies || []).join(', '));

  async function saveAndAdvance(nextStep: number, complete = false) {
    setSaving(true);
    try {
      await api.updateProfile({
        fullName,
        journeyMode,
        stageLabel,
        location,
        longTermGoal,
        weeklyHours: Number(weeklyHours),
        timelineWeeks: Number(timelineWeeks),
        budgetPreference,
        constraints,
        hobbies: hobbiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        onboardingStep: nextStep,
        onboardingCompleted: complete || profile?.onboardingCompleted || false,
      });
      await refreshWorkspace();
      if (complete) {
        pushToast('success', 'Profile saved! Ready for your next step.');
        navigate(journeyMode === 'discover' ? '/discover' : '/target-lab');
      } else {
        setStep(nextStep);
        pushToast('info', 'Progress saved automatically.');
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function addEducationRow() {
    if (!edDegree.trim() && !edStream.trim()) return;
    await api.addEducation({
      level: edLevel,
      degree: edDegree,
      institution: '',
      yearLabel: '',
      stream: edStream,
      coursework: edCoursework
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    });
    setEdDegree('');
    setEdStream('');
    setEdCoursework('');
    await refreshWorkspace();
    pushToast('success', 'Education entry saved.');
  }

  async function addSkillRow() {
    if (!skillName.trim()) return;
    await api.upsertSkill({
      name: skillName.trim(),
      category: 'technical',
      level: skillLevel,
      evidenceStatus: skillEvidence,
      source: 'Onboarding profile entry',
      confidence: skillEvidence === 'project_supported' || skillEvidence === 'demonstrated' ? 0.8 : 0.45,
    });
    setSkillName('');
    await refreshWorkspace();
    pushToast('success', 'Skill saved with evidence label.');
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <SectionHeader
        eyebrow={`Step ${step + 1} of ${STEPS.length}`}
        title="Build your evidence baseline"
        accentWord="evidence"
        subtitle="Every step saves immediately and stays editable. Skip what you don't know yet."
        journey={journeyMode}
      />

      {/* Stepper Bar */}
      <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Onboarding steps">
        {STEPS.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
              idx === step
                ? 'border-[#1D4E68] bg-white font-bold text-[#1A1D2E] shadow-xs'
                : idx < step
                  ? 'border-[#99DBD4] bg-[#E6F6F4] text-[#0F766E] font-medium'
                  : 'border-[#E5DCCD] bg-[#F5EFE6] text-[#4E546C]'
            }`}
          >
            <span className="block truncate">
              {idx + 1}. {s.title}
            </span>
          </button>
        ))}
      </div>

      {/* Why we ask banner */}
      <div className="rounded-2xl bg-[#EBF2FE] border border-[#BDD4FC] px-4 py-3 flex items-start gap-2.5 text-xs text-[#1E3A8A]">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{STEPS[step].whyWeAsk}</span>
      </div>

      <Card clay>
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ob-name" className="block text-xs font-semibold mb-1">
                  Your Name
                </label>
                <input
                  id="ob-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label htmlFor="ob-stage" className="block text-xs font-semibold mb-1">
                  Current Stage
                </label>
                <select
                  id="ob-stage"
                  value={stageLabel}
                  onChange={(e) => setStageLabel(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                >
                  <option>Class 12 Student</option>
                  <option>Undergraduate (Year 1–2)</option>
                  <option>Undergraduate (Year 3–4)</option>
                  <option>Postgraduate Student</option>
                  <option>Recent Graduate</option>
                  <option>Career Changer</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold mb-1.5">Preferred Journey Mode</span>
              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setJourneyMode('discover')}
                  className={`rounded-2xl border p-3.5 text-left text-sm cursor-pointer ${
                    journeyMode === 'discover'
                      ? 'border-[#D95D39] bg-[#FFF1E8]'
                      : 'border-[#DDD3C3] bg-[#FAF7F2]'
                  }`}
                >
                  <strong className="block text-[#B84320]">DISCOVER (Uncertain / Exploring)</strong>
                  <span className="text-xs text-[#4E546C]">Explore career families, compare roles & try-it experiments.</span>
                </button>
                <button
                  type="button"
                  onClick={() => setJourneyMode('advance')}
                  className={`rounded-2xl border p-3.5 text-left text-sm cursor-pointer ${
                    journeyMode === 'advance'
                      ? 'border-[#0F766E] bg-[#E9F5F4]'
                      : 'border-[#DDD3C3] bg-[#FAF7F2]'
                  }`}
                >
                  <strong className="block text-[#0F766E]">ADVANCE (Have a Target Direction)</strong>
                  <span className="text-xs text-[#4E546C]">Analyze job descriptions in Target Lab & close skill gaps.</span>
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ob-loc" className="block text-xs font-semibold mb-1">
                  City / Region (optional)
                </label>
                <input
                  id="ob-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Pune, India / Remote"
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label htmlFor="ob-goal" className="block text-xs font-semibold mb-1">
                  Goal or Curiosity (optional)
                </label>
                <input
                  id="ob-goal"
                  value={longTermGoal}
                  onChange={(e) => setLongTermGoal(e.target.value)}
                  placeholder="e.g., Find an entry-level Backend or GRC role"
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="ed-lvl" className="block text-xs font-semibold mb-1">
                  Level
                </label>
                <select
                  id="ed-lvl"
                  value={edLevel}
                  onChange={(e) => setEdLevel(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
                >
                  <option>Class 12</option>
                  <option>Undergraduate</option>
                  <option>Postgraduate</option>
                  <option>Diploma / Self-directed</option>
                </select>
              </div>
              <div>
                <label htmlFor="ed-deg" className="block text-xs font-semibold mb-1">
                  Degree / Board
                </label>
                <input
                  id="ed-deg"
                  value={edDegree}
                  onChange={(e) => setEdDegree(e.target.value)}
                  placeholder="e.g., B.Tech / B.Com / CBSE"
                  className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label htmlFor="ed-str" className="block text-xs font-semibold mb-1">
                  Stream / Major
                </label>
                <input
                  id="ed-str"
                  value={edStream}
                  onChange={(e) => setEdStream(e.target.value)}
                  placeholder="e.g., CSE / Commerce / Biology"
                  className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <input
                value={edCoursework}
                onChange={(e) => setEdCoursework(e.target.value)}
                placeholder="Key subjects / coursework (comma-separated, e.g., DBMS, Statistics, Accounts)"
                aria-label="Coursework"
                className="flex-1 rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
              <PillButton type="button" variant="secondary" size="sm" onClick={addEducationRow}>
                <Plus className="h-4 w-4" /> Add
              </PillButton>
            </div>

            {workspace && workspace.education.length > 0 && (
              <ul className="space-y-2 pt-2">
                {workspace.education.map((ed) => (
                  <li key={ed.id} className="flex items-center justify-between rounded-xl bg-[#FAF7F2] border border-[#E5DCCD] px-3.5 py-2.5 text-sm">
                    <div>
                      <strong>{ed.level}</strong> {ed.degree && `· ${ed.degree}`} {ed.stream && `(${ed.stream})`}
                      {ed.coursework.length > 0 && (
                        <p className="text-xs text-[#4E546C]">Coursework: {ed.coursework.join(', ')}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteEducation(ed.id);
                        await refreshWorkspace();
                      }}
                      aria-label="Remove education"
                      className="text-[#4E546C] hover:text-[#B91C1C] p-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-2.5">
              <input
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="Skill (e.g., SQL, Python, Risk Assessment)"
                aria-label="Skill name"
                className="sm:col-span-2 rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                aria-label="Skill level"
                className="rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <select
                value={skillEvidence}
                onChange={(e) => setSkillEvidence(e.target.value as EvidenceStatus)}
                aria-label="Evidence status"
                className="rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              >
                <option value="self_reported">Self-Reported</option>
                <option value="project_supported">Project-Supported</option>
                <option value="demonstrated">Demonstrated</option>
                <option value="not_assessed">Not Assessed</option>
              </select>
            </div>
            <PillButton type="button" variant="secondary" size="sm" onClick={addSkillRow}>
              <Plus className="h-4 w-4" /> Save Skill to Profile
            </PillButton>

            <div className="space-y-2 pt-2">
              {(workspace?.skills || []).map((sk) => (
                <div key={sk.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] border border-[#E5DCCD] px-3.5 py-2.5 text-sm">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-semibold">{sk.name}</span>
                    <span className="text-xs text-[#4E546C] capitalize">({sk.level})</span>
                    <EvidenceBadge status={sk.evidenceStatus} />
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
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="ob-hours" className="block text-xs font-semibold mb-1">
                  Weekly Study Hours
                </label>
                <input
                  id="ob-hours"
                  type="number"
                  min={1}
                  max={60}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label htmlFor="ob-weeks" className="block text-xs font-semibold mb-1">
                  Target Timeline (Weeks)
                </label>
                <input
                  id="ob-weeks"
                  type="number"
                  min={2}
                  max={52}
                  value={timelineWeeks}
                  onChange={(e) => setTimelineWeeks(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                />
              </div>
              <div>
                <label htmlFor="ob-budget" className="block text-xs font-semibold mb-1">
                  Learning Budget
                </label>
                <select
                  id="ob-budget"
                  value={budgetPreference}
                  onChange={(e) => setBudgetPreference(e.target.value as 'free_only' | 'low_cost' | 'flexible')}
                  className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                >
                  <option value="free_only">₹0 Free resources only</option>
                  <option value="low_cost">Free first, low-cost optional</option>
                  <option value="flexible">Flexible</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ob-hobbies" className="block text-xs font-semibold mb-1">
                Hobbies & Extracurriculars (optional, comma-separated)
              </label>
              <input
                id="ob-hobbies"
                value={hobbiesText}
                onChange={(e) => setHobbiesText(e.target.value)}
                placeholder="e.g., Logic puzzles, organizing club events, reading security write-ups"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
              />
            </div>

            <div>
              <label htmlFor="ob-const" className="block text-xs font-semibold mb-1">
                Schedule or Financial Constraints (optional)
              </label>
              <input
                id="ob-const"
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                placeholder="e.g., Semester exams next month; weekends only"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-6 mt-6 border-t border-[#E5DCCD]">
          <PillButton
            type="button"
            variant="ghost"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </PillButton>

          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <>
                <PillButton type="button" variant="secondary" onClick={() => setStep((s) => s + 1)}>
                  Skip for now
                </PillButton>
                <PillButton type="button" journey={journeyMode} loading={saving} onClick={() => saveAndAdvance(step + 1)}>
                  Save & Next <ArrowRight className="h-4 w-4" />
                </PillButton>
              </>
            ) : (
              <PillButton type="button" journey={journeyMode} loading={saving} onClick={() => saveAndAdvance(3, true)}>
                <CheckCircle2 className="h-4 w-4" /> Finish & Launch Workspace
              </PillButton>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
