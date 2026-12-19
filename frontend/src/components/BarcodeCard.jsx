import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Copy, Check, Printer } from 'lucide-react';
import { CategoryBadge, KaratBadge } from './Badges';
import { formatNum } from '../services/api';

export default function BarcodeCard({ lot, docNumber, compact = false }) {
  const svgRef = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (svgRef.current && lot?.serial_number) {
      try {
        JsBarcode(svgRef.current, lot.serial_number, {
          format: 'CODE128',
          width: compact ? 1.5 : 1.9,
          height: compact ? 44 : 58,
          displayValue: true,
          font: 'JetBrains Mono',
          fontSize: compact ? 11 : 13,
          margin: 6,
          background: '#ffffff',
          lineColor: '#0F172A',
        });
      } catch (err) {
        console.error('JsBarcode render error:', err);
      }
    }
  }, [lot?.serial_number, compact]);

  if (!lot) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(lot.serial_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = lot.serial_number;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="printable-barcode rounded-xl border border-[#DCE1E8] bg-[#FDFCFA] p-5 shadow-card">
      <div className="flex items-start justify-between border-b border-[#DCE1E8] pb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
            PT Megah Abadi · Label Barcode
          </span>
          <h4 className="mt-1 text-sm font-bold text-[#0F172A]">{lot.material_name}</h4>
          <p className="font-mono text-xs font-medium text-[#475569]">{lot.material_code}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <CategoryBadge category={lot.category} />
          <KaratBadge karat={lot.karat_spec} />
        </div>
      </div>

      <div className="my-3.5 flex justify-center rounded-xl border border-dashed border-[#94A3B8] bg-white px-2 py-2.5">
        <svg ref={svgRef} className="max-w-full" />
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#EEF0F4] p-3 text-xs">
        <div>
          <span className="font-medium text-[#475569]">Satuan Utama</span>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {formatNum(lot.qty_base)} {lot.base_uom}
          </p>
        </div>
        <div>
          <span className="font-medium text-[#475569]">Satuan Alternatif</span>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {formatNum(lot.qty_alt)} {lot.alt_uom}
          </p>
        </div>
        <div>
          <span className="font-medium text-[#475569]">Referensi</span>
          <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">
            {lot.po_number || lot.spk_number || '-'}
          </p>
        </div>
        <div>
          <span className="font-medium text-[#475569]">Dokumen</span>
          <p className="mt-0.5 font-mono font-semibold text-[#0F172A]">{docNumber || lot.location}</p>
        </div>
      </div>

      {!compact && (
        <div className="no-print mt-4 flex items-center gap-2.5">
          <button type="button" onClick={handleCopy} className="btn-secondary flex-1">
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#065F46]" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#475569]" />
                <span>Salin Kode</span>
              </>
            )}
          </button>
          <button type="button" onClick={handlePrint} className="btn-primary flex-1">
            <Printer className="h-4 w-4" />
            <span>Cetak Label</span>
          </button>
        </div>
      )}
    </div>
  );
}
