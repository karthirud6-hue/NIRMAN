import { useRef, useState } from 'react';
import { Camera, FileText, Paperclip } from 'lucide-react';
import { Alert, Button, Spinner } from './ui';
import { friendlyError } from '../lib/errors';
import { formatDate } from '../lib/format';
import { db } from '../lib/supabase';
import { signedUrls, uploadDocument, validateFile, type UploadTarget } from '../lib/upload';
import { must, useAsync } from '../lib/useAsync';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../features/workspace/WorkspaceProvider';

type Filter = { column: 'financial_entry_id' | 'site_update_id' | 'project_id'; value: string };

type Props = {
  title: string;
  filter: Filter;
  target: Omit<UploadTarget, 'businessId'>;
  canUpload: boolean;
  emptyText?: string;
  /** When set, the user picks the document type before uploading. */
  typeOptions?: Array<UploadTarget['documentType']>;
};

const DOC_TYPE_LABEL: Record<string, string> = {
  photo: 'Photo',
  bill: 'Bill',
  invoice: 'Invoice',
  drawing: 'Drawing',
  approval: 'Approval',
  report: 'Report',
  other: 'Document',
};

/** Lists private files for a record, with short-lived links, and lets permitted users add more. */
export function Attachments({ title, filter, target, canUpload, emptyText = 'No files yet.', typeOptions }: Props) {
  const { current, can } = useWorkspace();
  const { session } = useAuth();
  const businessId = current?.businessId ?? '';
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [docType, setDocType] = useState(target.documentType);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const docs = useAsync(async () => {
    let q = db()
      .from('documents')
      .select('id, document_type, storage_path, original_name, mime_type, size_bytes, uploaded_by, created_at, archived_at')
      .eq(filter.column, filter.value)
      .is('archived_at', null)
      .order('created_at', { ascending: false });
    if (filter.column === 'project_id') q = q.is('site_update_id', null).is('financial_entry_id', null);
    const rows = must(await q);
    const urls = await signedUrls(rows.map((r) => r.storage_path));
    return rows.map((r) => ({ ...r, url: urls.get(r.storage_path) ?? null }));
  }, [filter.column, filter.value]);

  async function onFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setMessage(null);
    const files = [...list];
    let ok = 0;
    for (const [i, file] of files.entries()) {
      const problem = validateFile(file);
      if (problem) {
        setMessage({ tone: 'error', text: `${file.name}: ${problem}` });
        continue;
      }
      setUploading(`Uploading ${i + 1} of ${files.length}…`);
      try {
        await uploadDocument(file, { ...target, documentType: docType, businessId });
        ok++;
      } catch (e) {
        setMessage({ tone: 'error', text: `${file.name}: ${friendlyError(e)}` });
      }
    }
    setUploading(null);
    if (ok > 0) {
      if (ok === files.length) setMessage({ tone: 'success', text: ok === 1 ? 'File uploaded.' : `${ok} files uploaded.` });
      docs.reload();
    }
    if (cameraRef.current) cameraRef.current.value = '';
    if (fileRef.current) fileRef.current.value = '';
  }

  async function archive(id: string) {
    const { error } = await db().rpc('archive_document', { p_document_id: id });
    if (error) setMessage({ tone: 'error', text: friendlyError(error) });
    else {
      setMessage({ tone: 'success', text: 'File removed from the list (kept in the archive).' });
      docs.reload();
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {canUpload && (
          <div className="flex flex-wrap gap-2">
            {typeOptions && (
              <select
                aria-label="Document type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as UploadTarget['documentType'])}
                className="min-h-11 rounded-lg border border-slate-300 bg-surface px-2 text-sm"
              >
                {typeOptions.map((t) => (
                  <option key={t} value={t}>
                    {DOC_TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            )}
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              aria-label="Take photo"
              onChange={(e) => void onFiles(e.target.files)}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              className="sr-only"
              aria-label="Choose files"
              onChange={(e) => void onFiles(e.target.files)}
            />
            <Button variant="secondary" disabled={!!uploading} onClick={() => cameraRef.current?.click()}>
              <Camera className="size-4" aria-hidden /> Photo
            </Button>
            <Button variant="secondary" disabled={!!uploading} onClick={() => fileRef.current?.click()}>
              <Paperclip className="size-4" aria-hidden /> File
            </Button>
          </div>
        )}
      </div>
      {uploading && <Spinner label={uploading} />}
      {message && (
        <div className="mt-3">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {docs.status === 'loading' && <Spinner />}
      {docs.status === 'error' && <Alert tone="error">{docs.error}</Alert>}
      {docs.status === 'ready' && docs.data.length === 0 && <p className="mt-2 text-sm text-slate-500">{emptyText}</p>}
      {docs.status === 'ready' && docs.data.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {docs.data.map((d) => {
            const isImage = d.mime_type.startsWith('image/');
            const canArchive =
              can('documents.manage') || (d.uploaded_by === session?.user.id && Date.now() - new Date(d.created_at).getTime() < 24 * 3600 * 1000);
            return (
              <li key={d.id} className="overflow-hidden rounded-lg ring-1 ring-slate-200">
                <a
                  href={d.url ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block aspect-[4/3] bg-slate-100"
                  aria-label={`Open ${d.original_name}`}
                >
                  {isImage && d.url ? (
                    <img src={d.url} alt={d.original_name} loading="lazy" className="size-full object-cover" />
                  ) : (
                    <span className="flex size-full flex-col items-center justify-center gap-1 text-slate-500">
                      <FileText className="size-8" aria-hidden />
                      <span className="text-xs">PDF</span>
                    </span>
                  )}
                </a>
                <div className="p-2 text-xs">
                  <p className="truncate font-medium text-slate-800" title={d.original_name}>
                    {d.original_name}
                  </p>
                  <p className="text-slate-500">
                    {DOC_TYPE_LABEL[d.document_type] ?? d.document_type} · {formatDate(d.created_at)}
                  </p>
                  {canArchive && (
                    <button type="button" onClick={() => void archive(d.id)} className="mt-1 min-h-8 text-red-700 hover:underline">
                      Remove
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-400">Files are private. Links expire after 5 minutes; reload the page to refresh them.</p>
    </section>
  );
}
