import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  EyeOff,
  Layers,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              FormFlow
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/forms/workshop-registration-2026"
              className="hidden sm:inline-flex text-sm font-medium text-slate-600 hover:text-indigo-600 px-3 py-2"
            >
              Live Demo Form
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-slate-900 px-3 py-2"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white pt-16 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-semibold text-indigo-700 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            First-Party Form Event Analytics + Optional GA4
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight">
            See exactly where respondents{' '}
            <span className="text-indigo-600">hesitate, fail validation, or drop off</span>
          </h1>
          <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            FormFlow pairs a configurable no-code form builder with a privacy-conscious event
            pipeline. Measure views, starts, field errors, completion times, and estimated
            abandonment—without ever storing raw answers in analytics.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-700 transition"
            >
              Launch Creator Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/forms/workshop-registration-2026"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Try Live Workshop Form
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="py-16 border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Built for trustworthy form diagnostics
            </h2>
            <p className="text-slate-600 mt-2">
              Transparent formulas, strict privacy boundaries, and clear source separation.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="card-surface p-6">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900">No-Code Form Editor</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                9 field types with client + server validation, versioned publishing snapshots, and
                exact live preview parity.
              </p>
            </div>

            <div className="card-surface p-6">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900">Field-Level Friction</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Track reach, completion rate, error rate by category, average time on field, and
                non-causal drop-off indicators.
              </p>
            </div>

            <div className="card-surface p-6">
              <div className="h-10 w-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <EyeOff className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900">Privacy by Separation</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Submitted answers live separately from analytics events. Zero raw text, keystrokes,
                or PII enter the event stream.
              </p>
            </div>

            <div className="card-surface p-6">
              <div className="h-10 w-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-4">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900">Optional GA4 Data API</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Connect a GA4 property for supplementary traffic and engagement reporting, clearly
                separated from MongoDB metrics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Placeholder (Section 5) */}
      <section className="py-16 bg-slate-50 border-t border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-slate-900">Simple deployment tiers</h2>
            <p className="text-sm text-slate-600 mt-1">
              Open-architecture MERN implementation ready for portfolio, campus, or team rollout.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: 'Starter',
                price: '$0',
                desc: 'Individual creators & academic prototypes',
                features: ['Unlimited draft forms', 'First-party event pipeline', 'Smart rule-based insights'],
              },
              {
                name: 'Creator Pro',
                price: '$19/mo',
                desc: 'Active event & survey operations',
                featured: true,
                features: ['CSV response exports', 'GA4 Data API bridge', 'Custom inactivity windows'],
              },
              {
                name: 'Platform Admin',
                price: 'Custom',
                desc: 'Organization governance & audit trails',
                features: ['Admin health console', 'Ingestion error monitoring', 'Audit log history'],
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl p-6 bg-white border ${
                  tier.featured ? 'border-indigo-500 ring-2 ring-indigo-100 shadow-md' : 'border-slate-200'
                }`}
              >
                <h3 className="font-bold text-slate-900">{tier.name}</h3>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">{tier.price}</p>
                <p className="text-xs text-slate-500 mt-1">{tier.desc}</p>
                <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="py-8 border-t border-slate-200 text-center text-xs text-slate-500">
        FormFlow — MERN Stack Smart Form Analytics & User Behaviour Intelligence Platform
      </footer>
    </div>
  );
}
