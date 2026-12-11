import { FileImage, FileText, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EvidenceItem } from '../../../types';
import { StatusLabel } from '../../../components/common/StatusLabel';

interface EvidenceCardProps {
  item: EvidenceItem;
}

export function EvidenceCard({ item }: EvidenceCardProps) {
  const isImage = item.mimeType.startsWith('image/');
  const sizeKb = Math.max(1, Math.round(item.fileSizeBytes / 1024));

  return (
    <article className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--accent-blue)]"
              aria-hidden="true"
            >
              {isImage ? (
                <FileImage className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <h4 className="truncate text-sm font-semibold text-[var(--primary)]">
                {item.filename}
              </h4>
              <p className="text-xs text-[var(--secondary)]">
                {item.platform} · {sizeKb} KB
              </p>
            </div>
          </div>
          <StatusLabel
            tone="warning"
            icon={<ShieldAlert className="h-3 w-3" />}
          >
            Preview only
          </StatusLabel>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          <StatusLabel tone="neutral">SHA-256: Pending backend</StatusLabel>
          <StatusLabel tone="neutral">
            OCR: {item.ocrStatus === 'not_started' ? 'Not started' : 'Pending backend'}
          </StatusLabel>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
        <span className="text-[var(--secondary)]">
          Added {new Date(item.uploadedAt).toLocaleDateString('en-IN')}
        </span>
        <Link
          to={`/evidence/${item.id}`}
          className="font-medium text-[var(--accent-blue)] hover:underline"
        >
          View details
        </Link>
      </div>
    </article>
  );
}
