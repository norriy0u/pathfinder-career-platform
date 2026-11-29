import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Columns3, Compass, FlaskConical, RefreshCw, Sparkles, X } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { DiscoverExplorationInput, InferredSkillCandidate } from '@shared/types';

export function DiscoverPage() {
  const { workspace, catalog, refreshWorkspace, pushToast } = useApp();
  const navigate = useNavigate();

  const latestExp = workspace?.explorations[0];
  const [likedSubjects, setLikedSubjects] = useState(
    (latestExp?.input.likedSubjects || ['Biology', 'Computer Basics', 'Visual Explanations']).join(', '),
  );
  const [dislikedSubjects, setDislikedSubjects] = useState(
    (latestExp?.input.dislikedSubjects || ['Rote Memorization']).join(', '),
  );
  const [hobbies, setHobbies] = useState(
    (latestExp?.input.hobbies || workspace?.profile.hobbies || ['Editing science newsletters', 'Logic puzzles']).join(', '),
  );
  const [naturalActivities, setNaturalActivities] = useState(
    (latestExp?.input.naturalActivities || ['Explaining complex ideas simply', 'Organizing team schedules']).join(', '),
  );
  const [strengths, setStrengths] = useState(
    (latestExp?.input.strengths || ['Analytical thinking', 'Clear writing']).join(', '),
  );
  const [struggles, setStruggles] = useState(
    (latestExp?.input.struggles || ['Unstructured ambiguity without feedback']).join(', '),
  );
  const [workEnvironment, setWorkEnvironment] = useState<DiscoverExplorationInput['workEnvironment']>(
    latestExp?.input.workEnvironment || 'balanced',
  );
  const [workStyles, setWorkStyles] = useState<string[]>(
    latestExp?.input.workStyles || ['analytical', 'creative', 'research'],
  );
  const [mobility, setMobility] = useState<DiscoverExplorationInput['mobility']>(
    latestExp?.input.mobility || 'relocate_country',
  );
  const [educationConstraint, setEducationConstraint] = useState(
    latestExp?.input.educationConstraint || 'Choosing undergraduate track / electives',
  );
  const [financialConstraint, setFinancialConstraint] = useState(
    latestExp?.input.financialConstraint || 'Prefer ₹0 free exploration first',
  );
  const [salaryExpectation, setSalaryExpectation] = useState(
    latestExp?.input.salaryExpectation || 'Steady early-career growth',
  );
  const [longTermGoals, setLongTermGoals] = useState(
    latestExp?.input.longTermGoals || 'Build meaningful products or research that help people',
  );

  const [submitting, setSubmitting] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [handledInferred, setHandledInferred] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [domainFilter, setDomainFilter] = useState('All');

  const splitCsv = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  function toggleStyle(tag: string) {
    setWorkStyles((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  }

  async function runExploration(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.exploreDiscover({
        likedSubjects: splitCsv(likedSubjects),
        dislikedSubjects: splitCsv(dislikedSubjects),
        interests: splitCsv(likedSubjects),
        hobbies: splitCsv(hobbies),
        naturalActivities: splitCsv(naturalActivities),
        strengths: splitCsv(strengths),
        struggles: splitCsv(struggles),
        workEnvironment,
        workStyles,
        mobility,
        educationConstraint,
        financialConstraint,
        salaryExpectation,
        longTermGoals,
        learningStyle: 'Low-cost hands-on experiments',
      });
      await refreshWorkspace();
      setHandledInferred({});
      pushToast('success', 'Exploration updated with supporting signals, uncertainties, and try-it experiments.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Exploration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInferredDecision(candidate: InferredSkillCandidate, action: 'accepted' | 'rejected') {
    setHandledInferred((prev) => ({ ...prev, [candidate.skillName]: action }));
    if (action === 'accepted') {
      await api.upsertSkill({
        name: candidate.skillName,
        category: candidate.suggestedCategory,
        level: 'beginner',
        evidenceStatus: 'inferred',
        source: candidate.derivedFromHobbyOrActivity,
        confidence: 0.35,
        notes: candidate.rationale,
      });
      await refreshWorkspace();
      pushToast('info', `Added "${candidate.skillName}" as an Inferred (Unverified) skill — verify anytime via assessment.`);
    }
  }

  function toggleCompare(roleId: string) {
    setCompareIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : prev.length < 3 ? [...prev, roleId] : [...prev.slice(1), roleId],
    );
  }

  const comparedRoles = (latestExp?.recommendations || []).filter((r) => compareIds.includes(r.roleId));
  const allRoles = catalog?.roles || [];
  const filteredCatalog =
    domainFilter === 'All' ? allRoles : allRoles.filter((r) => r.domain === domainFilter);

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="DISCOVER · Sunrise Exploratory Path"
        title="Explore careers without quiz labels"
        accentWord="quiz"
        subtitle="Reflect on what energizes or drains you. Get grounded career families, explicit supporting signals, trade-offs, and 1–2 hour low-cost experiments."
        journey="discover"
      />

      {/* Progressive Exploration Form */}
      <Card clay className="bg-gradient-to-b from-[#FFF9F4] to-white border-[#F4DFCE]">
        <form onSubmit={runExploration} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="disc-liked" className="block text-xs font-semibold mb-1">
                Subjects & Topics You Enjoy
              </label>
              <input
                id="disc-liked"
                value={likedSubjects}
                onChange={(e) => setLikedSubjects(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label htmlFor="disc-disliked" className="block text-xs font-semibold mb-1">
                Subjects or Tasks You Dislike / Drain You
              </label>
              <input
                id="disc-disliked"
                value={dislikedSubjects}
                onChange={(e) => setDislikedSubjects(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label htmlFor="disc-hobbies" className="block text-xs font-semibold mb-1">
                Hobbies & Extracurriculars (used for inferred skills only)
              </label>
              <input
                id="disc-hobbies"
                value={hobbies}
                onChange={(e) => setHobbies(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label htmlFor="disc-activities" className="block text-xs font-semibold mb-1">
                Natural Activities You Gravitate Toward
              </label>
              <input
                id="disc-activities"
                value={naturalActivities}
                onChange={(e) => setNaturalActivities(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label htmlFor="disc-strengths" className="block text-xs font-semibold mb-1">
                Personal Strengths
              </label>
              <input
                id="disc-strengths"
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
            <div>
              <label htmlFor="disc-struggles" className="block text-xs font-semibold mb-1">
                Struggles or Friction Points
              </label>
              <input
                id="disc-struggles"
                value={struggles}
                onChange={(e) => setStruggles(e.target.value)}
                className="w-full rounded-xl border border-[#E8D5C4] px-3.5 py-2 text-sm bg-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="disc-env" className="block text-xs font-semibold mb-1">
                Work Environment Preference
              </label>
              <select
                id="disc-env"
                value={workEnvironment}
                onChange={(e) => setWorkEnvironment(e.target.value as DiscoverExplorationInput['workEnvironment'])}
                className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2 text-sm bg-white"
              >
                <option value="people_focused">People-focused & collaborative</option>
                <option value="balanced">Balanced mix</option>
                <option value="independent">Independent deep work</option>
              </select>
            </div>
            <div>
              <label htmlFor="disc-mob" className="block text-xs font-semibold mb-1">
                Location / Mobility
              </label>
              <select
                id="disc-mob"
                value={mobility}
                onChange={(e) => setMobility(e.target.value as DiscoverExplorationInput['mobility'])}
                className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2 text-sm bg-white"
              >
                <option value="local_only">Stay in home city</option>
                <option value="relocate_country">Open to relocate nationally</option>
                <option value="remote_or_global">Remote / Global</option>
              </select>
            </div>
            <div>
              <span className="block text-xs font-semibold mb-1">Work Style Tags</span>
              <div className="flex flex-wrap gap-1.5">
                {['creative', 'analytical', 'practical', 'research', 'organisational'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleStyle(tag)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium border cursor-pointer capitalize ${
                      workStyles.includes(tag)
                        ? 'bg-[#D95D39] text-white border-[#D95D39]'
                        : 'bg-white text-[#4E546C] border-[#E8D5C4]'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              value={educationConstraint}
              onChange={(e) => setEducationConstraint(e.target.value)}
              placeholder="Education path / degree note"
              aria-label="Education constraint"
              className="rounded-xl border border-[#E8D5C4] px-3 py-2 text-xs bg-white"
            />
            <input
              value={financialConstraint}
              onChange={(e) => setFinancialConstraint(e.target.value)}
              placeholder="Financial / fee constraint"
              aria-label="Financial constraint"
              className="rounded-xl border border-[#E8D5C4] px-3 py-2 text-xs bg-white"
            />
            <input
              value={salaryExpectation}
              onChange={(e) => setSalaryExpectation(e.target.value)}
              placeholder="Salary expectations"
              aria-label="Salary expectation"
              className="rounded-xl border border-[#E8D5C4] px-3 py-2 text-xs bg-white"
            />
            <input
              value={longTermGoals}
              onChange={(e) => setLongTermGoals(e.target.value)}
              placeholder="Long-term aspirations"
              aria-label="Long-term goals"
              className="rounded-xl border border-[#E8D5C4] px-3 py-2 text-xs bg-white"
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
            <p className="text-xs text-[#4E546C]">
              Revise preferences anytime — PATHFINDER explains how your recommendations shift.
            </p>
            <PillButton type="submit" journey="discover" loading={submitting}>
              <RefreshCw className="h-4 w-4" /> {latestExp ? 'Update Exploration' : 'Explore Grounded Options'}
            </PillButton>
          </div>
        </form>
      </Card>

      {/* Exploration Output */}
      {latestExp && (
        <div className="space-y-6">
          {latestExp.revisionNote && (
            <div className="rounded-2xl bg-[#FFF1E8] border border-[#F7CBB4] px-4 py-3 text-xs text-[#9C3517]">
              <strong>Preference Revision Explained:</strong> {latestExp.revisionNote}
            </div>
          )}

          {/* Career Families */}
          <div className="grid md:grid-cols-3 gap-4">
            {latestExp.careerFamilies.map((fam) => (
              <Card key={fam.name} className="bg-white border-t-4 border-t-[#E59838]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">Career Family</span>
                <h3 className="font-display text-lg font-bold mt-0.5">{fam.name}</h3>
                <p className="text-xs text-[#4E546C] mt-1.5 leading-relaxed">{fam.whyFits}</p>
                <ul className="mt-2.5 space-y-1 text-xs text-[#1A1D2E]">
                  {fam.matchingSignals.map((sig) => (
                    <li key={sig}>• {sig}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          {/* Possible / Inferred Skills from Hobbies */}
          {latestExp.inferredSkills.length > 0 && (
            <Card className="bg-[#FEF4E2]/45 border-[#F7D79A]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-display text-lg font-bold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#B45309]" /> Possible / Inferred Skills from Hobbies
                  </h3>
                  <p className="text-xs text-[#78350F]">
                    These are <strong>never</strong> marked verified. Accept to track as Inferred (Unverified) or reject freely.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {latestExp.inferredSkills.map((cand) => {
                  const decision = handledInferred[cand.skillName] || (cand.status !== 'pending' ? cand.status : null);
                  return (
                    <div key={cand.skillName} className="rounded-2xl bg-white border border-[#F2D094] p-3.5 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm text-[#1A1D2E]">{cand.skillName}</strong>
                        <span className="rounded-full bg-[#FEF4E2] px-2 py-0.5 text-[10px] font-bold text-[#9A4707]">
                          Inferred Candidate
                        </span>
                      </div>
                      <p className="text-[#4E546C]">
                        <strong>Signal:</strong> {cand.derivedFromHobbyOrActivity}
                      </p>
                      <p className="text-[#666D86]">{cand.rationale}</p>
                      {decision ? (
                        <p className="font-semibold text-[#0F766E]">
                          {decision === 'accepted' ? 'Saved as Inferred (Unverified)' : 'Dismissed'}
                        </p>
                      ) : (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleInferredDecision(cand, 'accepted')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#0F766E] text-white px-3 py-1 font-semibold cursor-pointer"
                          >
                            <Check className="h-3 w-3" /> Accept as Inferred
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInferredDecision(cand, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] text-[#475569] px-3 py-1 font-semibold cursor-pointer"
                          >
                            <X className="h-3 w-3" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Specific Roles + Comparison Selector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold flex items-center gap-2">
                <Compass className="h-5 w-5 text-[#D95D39]" /> Grounded Role Candidates
              </h3>
              <span className="text-xs text-[#4E546C]">Select 2–3 roles to compare side by side</span>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {latestExp.recommendations.map((rec) => {
                const isSelected = compareIds.includes(rec.roleId);
                return (
                  <Card key={rec.roleId} className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#D95D39]">{rec.domain}</span>
                        <h4 className="font-display text-lg font-bold">{rec.roleTitle}</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            rec.coverageDepth === 'deep'
                              ? 'bg-[#E6F6F4] text-[#0F766E]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          {rec.coverageDepth === 'deep' ? 'Deep coverage' : 'Lighter coverage'}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCompare(rec.roleId)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                            isSelected
                              ? 'bg-[#1A1D2E] text-white border-[#1A1D2E]'
                              : 'bg-white text-[#4E546C] border-[#DDD3C3]'
                          }`}
                        >
                          {isSelected ? 'Comparing ✓' : 'Compare'}
                        </button>
                      </div>
                    </div>

                    <ProvenanceBadge provenance={rec.provenance} compact />
                    <p className="text-xs text-[#4E546C] leading-relaxed">{rec.whyItMayFit}</p>

                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-[#FFF8F3] border border-[#F4DFCE] p-2.5">
                        <strong className="text-[#B84320] block mb-1">Your Inputs Supporting This:</strong>
                        <ul className="space-y-0.5 text-[#4E546C]">
                          {rec.supportingUserInputs.map((s) => (
                            <li key={s}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] p-2.5">
                        <strong className="text-[#334155] block mb-1">What Remains Uncertain:</strong>
                        <ul className="space-y-0.5 text-[#475569]">
                          {rec.whatRemainsUncertain.map((u) => (
                            <li key={u}>• {u}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="text-xs space-y-1">
                      <p>
                        <strong>Education Pathway:</strong> {rec.educationPathway.join(' · ')}
                      </p>
                      <p className="text-[#7F1D1D]">
                        <strong>Trade-offs / Downsides:</strong> {rec.tradeOffs[0]}
                      </p>
                    </div>

                    {rec.tryItExperiments[0] && (
                      <div className="rounded-xl bg-[#E9F5F4] border border-[#B0DFDA] p-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-[#0F766E]">
                          <span className="flex items-center gap-1">
                            <FlaskConical className="h-3.5 w-3.5" /> Try-It Experiment: {rec.tryItExperiments[0].title}
                          </span>
                          <span>{rec.tryItExperiments[0].duration}</span>
                        </div>
                        <p className="text-[#134E4A] mt-1">{rec.tryItExperiments[0].description}</p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E5DCCD] flex justify-end">
                      <PillButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          navigate(
                            `/target-lab?roleId=${encodeURIComponent(rec.roleId)}&roleTitle=${encodeURIComponent(rec.roleTitle)}`,
                          )
                        }
                      >
                        Inspect in Target Lab <ArrowRight className="h-3.5 w-3.5" />
                      </PillButton>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Side-by-Side Comparison View */}
          {comparedRoles.length >= 2 && (
            <Card clay>
              <h3 className="font-display text-lg font-bold flex items-center gap-2 mb-4">
                <Columns3 className="h-5 w-5 text-[#D95D39]" /> Side-by-Side Role Comparison
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5DCCD]">
                      <th className="py-2 pr-4 font-bold text-[#4E546C]">Dimension</th>
                      {comparedRoles.map((r) => (
                        <th key={r.roleId} className="py-2 px-3 font-bold text-sm text-[#1A1D2E]">
                          {r.roleTitle}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA]">
                    <tr>
                      <td className="py-2.5 pr-4 font-semibold">Day-to-Day Work</td>
                      {comparedRoles.map((r) => (
                        <td key={r.roleId} className="py-2.5 px-3 text-[#4E546C]">
                          {r.dayToDay[0]}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-semibold">Typical Skills</td>
                      {comparedRoles.map((r) => (
                        <td key={r.roleId} className="py-2.5 px-3">
                          {r.typicalSkills.slice(0, 5).join(', ')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-semibold">Trade-offs</td>
                      {comparedRoles.map((r) => (
                        <td key={r.roleId} className="py-2.5 px-3 text-[#7F1D1D]">
                          {r.tradeOffs[0]}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-semibold">Low-Cost Try-It</td>
                      {comparedRoles.map((r) => (
                        <td key={r.roleId} className="py-2.5 px-3 text-[#0F766E]">
                          {r.tryItExperiments[0]?.title} ({r.tryItExperiments[0]?.duration})
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Multi-Domain Role Directory (Honest Coverage Labels) */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-lg font-bold">PATHFINDER Multi-Domain Career Directory ({allRoles.length} roles)</h3>
            <p className="text-xs text-[#4E546C]">
              18 deep Technology roles + 6 honestly labelled lighter-coverage roles across Commerce, Business, Science & Health-Tech.
            </p>
          </div>
          <select
            aria-label="Filter directory by domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="rounded-full border border-[#DDD3C3] px-3.5 py-1.5 text-xs bg-[#FAF7F2]"
          >
            <option value="All">All Domains ({allRoles.length})</option>
            {Array.from(new Set(allRoles.map((r) => r.domain))).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredCatalog.map((role) => (
            <div key={role.id} className="rounded-2xl border border-[#E5DCCD] bg-[#FAF7F2] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#1A1D2E]">{role.title}</span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    role.coverageDepth === 'deep'
                      ? 'bg-[#E6F6F4] text-[#0F766E]'
                      : 'bg-[#FEF4E2] text-[#9A4707]'
                  }`}
                >
                  {role.coverageDepth === 'deep' ? 'Deep Tech' : 'Light Coverage'}
                </span>
              </div>
              <p className="text-[#4E546C]">{role.summary}</p>
              <p className="text-[11px] text-[#666D86]">{role.coverageNote}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
