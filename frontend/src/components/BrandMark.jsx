import { Activity } from 'lucide-react';

export default function BrandMark({ compact = false }) {
  return (
    <span className={`brand-mark${compact ? ' brand-mark-compact' : ''}`}>
      <span className="brand-symbol" aria-hidden="true">
        <Activity size={20} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="brand-word">
          market<span>pulse</span>
        </span>
      )}
    </span>
  );
}
