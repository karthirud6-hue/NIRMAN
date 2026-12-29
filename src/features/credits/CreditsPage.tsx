import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLockup, Elevation, ThemeToggle } from '../../components/Brand';
import { Card } from '../../components/ui';
import { BRAND, DEVELOPER } from '../../lib/brand';

const METHODS: Array<[string, string]> = [
  ['Naive Bayes text classifier', 'Works out what an assistant question is asking, and suggests a category for a new expense from its description.'],
  ['Time-series forecasting', 'Compares three models on past months, then uses the most accurate one to estimate the next three months of spending.'],
  ['Outlier detection', 'Uses the median absolute deviation of each category to find amounts far above normal.'],
  ['Pareto (ABC) analysis', 'Ranks vendors by spending to show how much depends on a few of them.'],
  ['Cost projection', 'Compares budget used with time elapsed to estimate the final cost of each project.'],
];

const STACK: Array<[string, string]> = [
  ['Interface', 'React, TypeScript, Vite, Tailwind CSS'],
  ['Database and sign-in', 'Supabase (PostgreSQL with row-level security)'],
  ['Charts and icons', 'Recharts, Lucide'],
  ['Typeface', 'Archivo by Omnibus-Type (SIL Open Font License)'],
  ['Testing', 'Vitest, Testing Library, PGlite'],
  ['Hosting', 'Cloudflare'],
];

/** Public on purpose: it holds no business data, so it can be opened without an account. */
export function CreditsPage() {
  return (
    <div className="min-h-dvh bg-page">
      <header className="drafting-grid overflow-hidden bg-ink text-white">
        <div className="mx-auto max-w-5xl px-4 pt-4 pb-10 lg:px-8">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex min-h-11 items-center gap-2 text-sm text-white/75 hover:text-white">
              <ArrowLeft className="size-4" aria-hidden /> Back to the app
            </Link>
            <ThemeToggle className="text-white/75 hover:bg-white/10" />
          </div>
          <div className="mt-6 grid items-end gap-8 md:grid-cols-[1.3fr_1fr]">
            <div>
              <BrandLockup className="mb-8" />
              <p className="text-white/75">Designed and developed by</p>
              <h1 className="mt-1 text-4xl font-bold sm:text-5xl">{DEVELOPER}</h1>
              <p className="mt-4 max-w-md text-white/75">
                A college project built for {BRAND}: a construction management app covering projects, site reports, accounts and analytics.
              </p>
            </div>
            <Elevation className="hidden w-full text-white/70 md:block" />
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-2 lg:px-8">
        <Card>
          <h2 className="text-lg font-semibold">AI and data science</h2>
          <p className="mt-1 text-sm text-slate-600">Every method runs inside the browser. No business data is sent to an outside AI service.</p>
          <dl className="mt-4 space-y-4 text-sm">
            {METHODS.map(([name, text]) => (
              <div key={name}>
                <dt className="font-semibold text-slate-900">{name}</dt>
                <dd className="mt-0.5 text-slate-600">{text}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="text-lg font-semibold">Built with</h2>
          <p className="mt-1 text-sm text-slate-600">Thanks to the open-source projects and services behind this app.</p>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            {STACK.map(([name, text]) => (
              <div key={name} className="py-3">
                <dt className="text-slate-500">{name}</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{text}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </main>
    </div>
  );
}
