import { describe, expect, it } from 'vitest';
import { validateFile } from './upload';

const MB = 1024 * 1024;

describe('validateFile', () => {
  it('accepts photos up to 10 MB and PDFs up to 20 MB', () => {
    expect(validateFile({ type: 'image/jpeg', size: 10 * MB })).toBeNull();
    expect(validateFile({ type: 'image/png', size: 1 })).toBeNull();
    expect(validateFile({ type: 'application/pdf', size: 20 * MB })).toBeNull();
  });

  it('rejects other types, empty and oversized files', () => {
    expect(validateFile({ type: 'text/html', size: 10 })).toMatch(/Only photos/);
    expect(validateFile({ type: 'image/svg+xml', size: 10 })).toMatch(/Only photos/);
    expect(validateFile({ type: 'image/heic', size: 10 })).toMatch(/Only photos/);
    expect(validateFile({ type: 'image/jpeg', size: 0 })).toMatch(/empty/);
    expect(validateFile({ type: 'image/jpeg', size: 10 * MB + 1 })).toMatch(/max 10 MB/);
    expect(validateFile({ type: 'application/pdf', size: 20 * MB + 1 })).toMatch(/max 20 MB/);
  });
});
