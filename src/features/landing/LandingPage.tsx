import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, Sparkles, Target } from 'lucide-react';
import {
  AdvanceCompassSpot,
  PathfinderLogoMark,
  SunriseHorizonSpot,
  WayfinderMascotSVG,
} from '../../components/ui/Illustrations';
import { PillButton } from '../../components/ui/DuskPaper';
import { useApp } from '../../lib/authContext';

export function LandingPage() {
  const { token, loginDemo, pushToast } = useApp();
  const navigate = useNavigate();
  const [loadingVariant, setLoadingVariant] = useState<'advance' | 'discover' | null>(null);

  async function startDemo(variant: 'advance' | 'discover') {
    setLoadingVariant(variant);
    try {
      await loginDemo(variant);
      navigate(variant === 'discover' ? '/discover' : '/target-lab');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to start demo mode');
    } finally {
      setLoadingVariant(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1A1D2E]">
      {/* Top Nav (minimal frosted glass) */}
      <header className="sticky top-0 z-30 dp-glass border-b border-[#E5DCCD]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PathfinderLogoMark className="w-8 h-8" />
            <span className="font-display text-xl font-bold tracking-tight">PATHFINDER</span>
          </div>
          <div className="flex items-center gap-2.5">
            {token ? (
              <PillButton size="sm" onClick={() => navigate('/dashboard')}>
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </PillButton>
            ) : (
              <>
                <PillButton size="sm" variant="ghost" onClick={() => navigate('/auth')}>
                  Sign in
                </PillButton>
                <PillButton size="sm" onClick={() => navigate('/auth?mode=signup')}>
                  Get started free
                </PillButton>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Atmospheric Dusk-Gradient Hero (only on landing) */}
      <section className="dp-dusk-hero border-b border-[#E5DCCD]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/85 border border-[#E5DCCD] px-3.5 py-1 text-xs font-semibold text-[#1D4E68]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
              Career clarity, backed by evidence — ₹0 forever
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-[#1A1D2E]">
              See the exact <span className="italic text-[#D95D39]">evidence</span> between where you are and the career you want.
            </h1>
            <p className="text-base sm:text-lg text-[#4E546C] max-w-2xl leading-relaxed">
              Generic career quizzes and recycled roadmaps waste months. PATHFINDER helps uncertain students explore grounded options — and lets focused builders dissect real job descriptions into verifiable skill gaps, targeted projects, and adaptive weekly plans.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <PillButton
                size="lg"
                onClick={() => startDemo('advance')}
                loading={loadingVariant === 'advance'}
              >
                Try Sample Persona (Target Lab) <ArrowRight className="h-4 w-4" />
              </PillButton>
              <PillButton
                size="lg"
                journey="discover"
                variant="secondary"
                onClick={() => startDemo('discover')}
                loading={loadingVariant === 'discover'}
              >
                Explore Undecided Demo
              </PillButton>
            </div>
            <p className="text-xs text-[#666D86]">
              Sample Personas load pre-seeded demo data clearly labelled in the UI — or{' '}
              <button
                type="button"
                onClick={() => navigate('/auth?mode=signup')}
                className="underline font-semibold text-[#1D4E68] cursor-pointer"
              >
                create your own private profile
              </button>
              .
            </p>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="dp-clay p-6 sm:p-8 flex flex-col items-center text-center max-w-sm w-full bg-white/95">
              <WayfinderMascotSVG mode="neutral" className="w-40 h-40" />
              <div className="mt-2 w-full rounded-2xl bg-[#FAF7F2] border border-[#E5DCCD] p-3 text-left space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#1D4E68]">Hero: Target Lab</span>
                  <span className="font-mono-code text-[11px] text-[#0F766E]">JD → Evidence Matrix</span>
                </div>
                <p className="text-xs text-[#4E546C]">
                  Every requirement checked against your real status: <strong className="text-[#0F766E]">Verified</strong>,{' '}
                  <strong className="text-[#9A4707]">Inferred</strong>, or <strong className="text-[#B91C1C]">Gap</strong>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Distinct Journeys */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold">
            Two distinct journeys, built around <span className="italic text-[#0F766E]">clarity</span>
          </h2>
          <p className="text-sm sm:text-base text-[#4E546C] mt-1">
            Whether you are in Class 12 choosing a stream or a final-year student targeting a specific company role.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* DISCOVER — Sunrise */}
          <div className="dp-clay p-7 border-t-4 border-t-[#D95D39] bg-gradient-to-b from-[#FFF7F1] to-white flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <SunriseHorizonSpot />
                <span className="rounded-full bg-[#FFF1E8] border border-[#F7CBB4] px-3 py-1 text-xs font-bold text-[#C04A28]">
                  DISCOVER · Sunrise Path
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#1A1D2E]">Not sure which career fits?</h3>
              <p className="text-sm text-[#4E546C] mt-2 leading-relaxed">
                No personality-quiz labels. Reflect on subjects you enjoy, natural activities, constraints, and environment preferences. Compare realistic career families side by side with trade-offs and 1–2 hour “try it” experiments.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#1A1D2E]">
                <li className="flex items-start gap-2">
                  <Compass className="h-4 w-4 text-[#D95D39] mt-0.5 shrink-0" />
                  <span>Hobbies yield editable <strong>possible/inferred skills</strong> — never fake verified badges.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#D95D39] mt-0.5 shrink-0" />
                  <span>Covers technology plus honest lighter tracks in Commerce, Business, Science & Health-Tech.</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-[#F0E4D8] flex flex-wrap gap-3">
              <PillButton
                journey="discover"
                onClick={() => (token ? navigate('/discover') : navigate('/auth?mode=signup&journey=discover'))}
              >
                Start Discover Journey <ArrowRight className="h-4 w-4" />
              </PillButton>
            </div>
          </div>

          {/* ADVANCE — Deep Indigo-Teal */}
          <div className="dp-clay p-7 border-t-4 border-t-[#0F766E] bg-gradient-to-b from-[#F2FAF9] to-white flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <AdvanceCompassSpot />
                <span className="rounded-full bg-[#E9F5F4] border border-[#B0DFDA] px-3 py-1 text-xs font-bold text-[#0F766E]">
                  ADVANCE · Precision Path
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#1A1D2E]">Targeting a specific role or company?</h3>
              <p className="text-sm text-[#4E546C] mt-2 leading-relaxed">
                Open <strong>Target Lab</strong> to dissect a pasted job description or role, map requirements against your actual skill evidence, build role-specific projects, and execute an adaptable free-first roadmap.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#1A1D2E]">
                <li className="flex items-start gap-2">
                  <Target className="h-4 w-4 text-[#0F766E] mt-0.5 shrink-0" />
                  <span>Provenance badges on every output: JD quote vs Industry expectation vs AI vs Rule-based.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-[#0F766E] mt-0.5 shrink-0" />
                  <span>Adaptive skill checks, portfolio evidence upgrades & context-aware AI career coach.</span>
                </li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-[#DCECEB] flex flex-wrap gap-3">
              <PillButton
                journey="advance"
                onClick={() => (token ? navigate('/target-lab') : navigate('/auth?mode=signup&journey=advance'))}
              >
                Start Advance Journey <ArrowRight className="h-4 w-4" />
              </PillButton>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
