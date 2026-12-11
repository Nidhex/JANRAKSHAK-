import React, { useRef, useState } from 'react';
import { FolderOpen, Upload } from 'lucide-react';
import { SecondaryButton } from '../common/Buttons';

interface FileUploadAreaProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  maxSizeMb?: number;
  multiple?: boolean;
}

export function FileUploadArea({
  onFilesSelected,
  accept = '.jpg,.jpeg,.png,.pdf,.txt',
  maxSizeMb = 20,
  multiple = true,
}: FileUploadAreaProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    const files = Array.from(fileList);
    const oversized = files.find((f) => f.size > maxSizeMb * 1024 * 1024);
    if (oversized) {
      setLocalError(
        `"${oversized.name}" is larger than ${maxSizeMb} MiB. Please choose a smaller file.`
      );
      return;
    }
    onFilesSelected(files);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
          isDragging
            ? 'border-[var(--accent-blue)] bg-[#EEF4F8]'
            : 'border-[var(--border)] bg-[var(--surface)]'
        }`}
      >
        <div
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--accent-blue)]"
          aria-hidden="true"
        >
          <Upload className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-[var(--primary)]">
          Drag and drop screenshots, PDFs, or text exports here
        </p>
        <p className="mt-1 text-xs text-[var(--secondary)]">
          Allowed formats: JPG, JPEG, PNG, PDF, TXT (up to {maxSizeMb} MiB per
          file)
        </p>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          aria-label="Choose evidence files"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div className="mt-4">
          <SecondaryButton
            icon={<FolderOpen className="h-4 w-4" />}
            onClick={() => inputRef.current?.click()}
          >
            Browse files
          </SecondaryButton>
        </div>
      </div>

      {localError && (
        <p role="alert" className="text-xs font-medium text-[var(--danger)]">
          {localError}
        </p>
      )}
    </div>
  );
}
