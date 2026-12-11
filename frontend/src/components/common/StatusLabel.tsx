import React from 'react';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

interface StatusLabelProps {
  children: React.ReactNode;
  tone?: StatusTone;
  icon?: React.ReactNode;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-[#F1EFE8] text-[#253B50] border-[#E7E5DE]',
  info: 'bg-[#EEF4F8] text-[#355A7A] border-[#D3E1EC]',
  success: 'bg-[#EFF5EE] text-[#456343] border-[#D3E3D0]',
  warning: 'bg-[#FBF5EA] text-[#8A5E1E] border-[#EEDBB8]',
  danger: 'bg-[#FBF0F0] text-[#923636] border-[#ECCDCD]',
};

export function StatusLabel({
  children,
  tone = 'neutral',
  icon,
}: StatusLabelProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
