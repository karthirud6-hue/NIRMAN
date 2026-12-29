import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ShieldCheck } from 'lucide-react';
import { Alert, Button, PageHeader, Spinner, cx } from '../../components/ui';
import { todayIST } from '../../lib/format';
import { useAsync } from '../../lib/useAsync';
import { loadDataset } from '../analytics/data';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { ask, SUGGESTIONS, type Answer } from './engine';

type Turn = { id: number; question: string; answer: Answer };

export function AssistantPage() {
  const { current } = useWorkspace();
  // Keyed by business so one business's answers never stay on screen after switching to another.
  return <Conversation key={current?.businessId} businessId={current?.businessId ?? ''} />;
}

function Conversation({ businessId }: { businessId: string }) {
  const { can } = useWorkspace();
  const data = useAsync(() => loadDataset(businessId), [businessId]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const latest = useRef<HTMLLIElement>(null);
  // Braces matter: newer browsers return a promise here, which React would mistake for a clean-up function.
  useEffect(() => {
    void latest.current?.scrollIntoView({ block: 'nearest' });
  }, [turns]);

  function submit(question: string) {
    const q = question.trim();
    if (!q || data.status !== 'ready') return;
    const answer = ask(q, data.data, todayIST(), { budget: can('finance.view_budget'), site: can('site_updates.view') });
    setTurns((t) => [...t, { id: t.length, question: q, answer }]);
    setDraft('');
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Assistant" description="Ask about your projects and accounts in plain English." />
      {data.status === 'loading' && <Spinner label="Reading your records…" />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && (
        <>
          <ol aria-live="polite" className="space-y-6">
            {turns.map((t, i) => (
              <li key={t.id} ref={i === turns.length - 1 ? latest : undefined} className="scroll-mb-48 space-y-3">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-700 px-4 py-2.5 text-white">{t.question}</p>
                <AnswerCard answer={t.answer} />
              </li>
            ))}
          </ol>

          <div className={cx('sticky bottom-14 bg-page pt-4 pb-3 lg:bottom-0', turns.length > 0 && 'mt-4')}>
            <ul aria-label="Example questions" className={cx('mb-3 flex gap-2', turns.length ? 'overflow-x-auto p-1' : 'flex-wrap')}>
              {SUGGESTIONS.map((s) => (
                <li key={s} className="shrink-0">
                  <button type="button" onClick={() => submit(s)} className="min-h-10 rounded-full bg-surface px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-brand-50">
                    {s}
                  </button>
                </li>
              ))}
            </ul>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                submit(draft);
              }}
              className="flex gap-2 rounded-2xl bg-surface p-2 shadow-sm ring-1 ring-slate-300"
            >
              <input
                aria-label="Your question"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={200}
                placeholder="e.g. labour cost last month"
                className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-3 text-base placeholder:text-slate-500"
              />
              <Button type="submit" aria-label="Ask" className="w-11 px-0!">
                <ArrowUp className="size-5" aria-hidden />
              </Button>
            </form>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              Runs in this browser. Your questions and records are not sent to an outside AI service.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function AnswerCard({ answer }: { answer: Answer }) {
  return (
    <div className="rounded-2xl rounded-bl-sm bg-surface p-4 shadow-sm ring-1 ring-slate-200">
      <p className="font-medium text-slate-900">{answer.text}</p>
      {answer.table && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                {answer.table.head.map((h, i) => (
                  <th key={i} className={cx('py-1.5 pr-3 font-medium last:pr-0', isNumeric(answer, i) && 'text-right')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {answer.table.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (
                    <td key={i} className={cx('py-2 pr-3 last:pr-0', isNumeric(answer, i) && 'text-right whitespace-nowrap')}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(answer.basis || answer.link) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-500">
          {answer.basis && <p className="max-w-prose">{answer.basis}</p>}
          {answer.link && (
            <Link to={answer.link.to} className="text-sm font-medium text-link hover:underline">
              {answer.link.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

/** Amount, share and count columns line up on the right. */
function isNumeric(answer: Answer, column: number) {
  return answer.table!.rows.every((r) => /^-?[₹\d][\d,.₹]*(%|K|L|Cr)?( to .+)?$/.test(r[column] ?? '') && !/^\d\d\/\d\d\/\d{4}$/.test(r[column] ?? ''));
}
