import React from 'react';
import { RotateCcw } from 'lucide-react';
import './materials.css';

export default function MaterialsHeader({ title, description, count, loading, onReset, children }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight text-navy-950">{title}</h2>
          {count != null && (
            <span role="status" className="rounded-full bg-slate-200/70 px-3 py-1 text-xs font-semibold tabular-nums text-slate-700">
              {loading ? 'Loading…' : count}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {onReset && (
          <button type="button" onClick={onReset} className="btn-secondary">
            <RotateCcw size={15} /> Reset filters
          </button>
        )}
        {children}
      </div>
    </section>
  );
}
