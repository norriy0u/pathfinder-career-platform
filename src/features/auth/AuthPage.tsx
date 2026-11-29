import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { PillButton } from '../../components/ui/DuskPaper';
import { PathfinderLogoMark } from '../../components/ui/Illustrations';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'signup' ? 'signup' : 'login';
  const initialJourney = params.get('journey') === 'discover' ? 'discover' : 'advance';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [journeyMode, setJourneyMode] = useState<'discover' | 'advance'>(initialJourney);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const { loginWithToken, loginDemo, pushToast } = useApp();
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await api.signup({ email, password, fullName, journeyMode });
        if (res.requiresEmailConfirmation) {
          setInfoMsg(res.message || 'Check your email to confirm your account.');
          return;
        }
        if (res.token) {
          await loginWithToken(res.token);
          pushToast('success', 'Welcome to PATHFINDER! Let us set up your baseline.');
          navigate('/onboarding');
        }
      } else {
        const res = await api.login({ email, password });
        await loginWithToken(res.token);
        pushToast('success', 'Signed back in.');
        navigate(res.profile.onboardingCompleted ? '/dashboard' : '/onboarding');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4E546C] hover:text-[#1A1D2E] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to overview
        </button>

        <div className="dp-clay p-7 space-y-5 bg-white">
          <div className="flex items-center gap-2.5">
            <PathfinderLogoMark className="w-8 h-8" />
            <div>
              <h1 className="font-display text-2xl font-bold">
                {mode === 'signup' ? 'Create your PATHFINDER account' : 'Welcome back'}
              </h1>
              <p className="text-xs text-[#4E546C]">Free forever · Export or delete your data anytime</p>
            </div>
          </div>

          <div className="flex rounded-full bg-[#F2ECE2] p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold cursor-pointer ${
                mode === 'login' ? 'bg-white shadow-xs text-[#1A1D2E]' : 'text-[#4E546C]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-full py-1.5 text-xs font-semibold cursor-pointer ${
                mode === 'signup' ? 'bg-white shadow-xs text-[#1A1D2E]' : 'text-[#4E546C]'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-[#FDECEC] border border-[#F8BABA] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-xl bg-[#E6F6F4] border border-[#99DBD4] px-3.5 py-2.5 text-xs font-medium text-[#0F766E]">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Riya Kulkarni"
                    className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold mb-1.5">Starting Journey</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setJourneyMode('discover')}
                      className={`rounded-xl border p-2.5 text-left text-xs cursor-pointer ${
                        journeyMode === 'discover'
                          ? 'border-[#D95D39] bg-[#FFF1E8] text-[#B84320] font-semibold'
                          : 'border-[#DDD3C3] bg-white text-[#4E546C]'
                      }`}
                    >
                      <span className="block font-bold">Discover</span>
                      Exploring options
                    </button>
                    <button
                      type="button"
                      onClick={() => setJourneyMode('advance')}
                      className={`rounded-xl border p-2.5 text-left text-xs cursor-pointer ${
                        journeyMode === 'advance'
                          ? 'border-[#0F766E] bg-[#E9F5F4] text-[#0F766E] font-semibold'
                          : 'border-[#DDD3C3] bg-white text-[#4E546C]'
                      }`}
                    >
                      <span className="block font-bold">Advance</span>
                      Have a target role
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
              />
            </div>

            <PillButton type="submit" loading={submitting} journey={journeyMode} className="w-full">
              {mode === 'signup' ? 'Create Account & Continue' : 'Sign In'} <ArrowRight className="h-4 w-4" />
            </PillButton>
          </form>

          <div className="pt-4 border-t border-[#E5DCCD] space-y-2">
            <p className="text-xs font-semibold text-[#4E546C] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" /> Or explore immediately with Sample Personas:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await loginDemo('advance');
                  navigate('/target-lab');
                }}
              >
                Advance Demo
              </PillButton>
              <PillButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await loginDemo('discover');
                  navigate('/discover');
                }}
              >
                Discover Demo
              </PillButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
