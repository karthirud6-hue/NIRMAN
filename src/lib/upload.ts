import { db } from './supabase';

export const BUCKET = 'business-files';
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_TYPES = [...IMAGE_TYPES, 'application/pdf'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

export type DocumentType = 'photo' | 'bill' | 'invoice' | 'drawing' | 'approval' | 'report' | 'other';

/** Client-side pre-check (the database re-validates the declared and the stored file). */
export function validateFile(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    return 'Only photos (JPEG, PNG, WebP) and PDF files can be uploaded.';
  }
  if (file.size <= 0) return 'The file is empty.';
  const max = file.type === 'application/pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > max) return `File is too large (max ${max / 1024 / 1024} MB).`;
  return null;
}

/**
 * Shrinks photos over 300 KB to at most 1600px on the long side as JPEG (typically 200–400 KB),
 * to save mobile data on site and fit the Supabase free plan's 1 GB of file storage.
 * 1600px keeps printed bills readable. Small images and PDFs are returned unchanged.
 */
export async function compressImage(file: File): Promise<File> {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type) || file.size < 300 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.78));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // Fall back to the original if the browser can't decode it.
  }
}

export type UploadTarget = {
  businessId: string;
  documentType: DocumentType;
  projectId?: string;
  siteUpdateId?: string;
  financialEntryId?: string;
};

/**
 * Upload handshake: reserve (DB checks permission/type/size) -> upload to the
 * reserved private path -> complete (DB verifies the stored object).
 * Throws on any failure; the document only becomes visible when complete.
 */
export async function uploadDocument(original: File, target: UploadTarget): Promise<string> {
  const precheck = validateFile(original);
  if (precheck) throw new Error(precheck);
  const file = await compressImage(original);
  const client = db();

  const { data: reserved, error: reserveError } = await client.rpc('begin_document_upload', {
    p_business_id: target.businessId,
    p_document_type: target.documentType,
    p_original_name: original.name.slice(0, 200) || 'file',
    p_mime_type: file.type,
    p_size_bytes: file.size,
    ...(target.projectId && { p_project_id: target.projectId }),
    ...(target.siteUpdateId && { p_site_update_id: target.siteUpdateId }),
    ...(target.financialEntryId && { p_financial_entry_id: target.financialEntryId }),
  });
  if (reserveError) throw reserveError;
  const slot = reserved?.[0];
  if (!slot) throw new Error('Upload could not be started');

  const { error: uploadError } = await client.storage.from(BUCKET).upload(slot.storage_path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: '3600',
  });
  if (uploadError) throw uploadError;

  const { error: completeError } = await client.rpc('complete_document_upload', { p_document_id: slot.document_id });
  if (completeError) throw completeError;
  return slot.document_id;
}

/** Short-lived signed URLs (5 minutes) for private files. */
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const { data, error } = await db().storage.from(BUCKET).createSignedUrls(paths, 300);
  if (error) throw error;
  const map = new Map<string, string>();
  for (const item of data ?? []) if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  return map;
}
