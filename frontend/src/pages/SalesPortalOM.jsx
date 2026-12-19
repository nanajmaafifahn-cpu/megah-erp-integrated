import React, { useState } from 'react';
import { ExternalLink, Code2, Copy, Check, X } from 'lucide-react';

const SALES_PORTAL_URL = 'https://megah-erp.vercel.app/';

const SAMPLE_DEDUCT_BODY = JSON.stringify(
  {
    serial_number: 'MA-FG-20261129-0002',
    so_number: 'SO-2026-001',
    branch_channel: 'CABANG / EVENT',
    sold_by: 'Staff Sales',
  },
  null,
  2
);

export default function SalesPortalOM({ onNotify }) {
  const [showApiModal, setShowApiModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const apiOrigin =
    (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || window.location.origin;

  const endpoints = [
    {
      key: 'fg-stock',
      method: 'GET',
      label: 'Stok Barang Jadi (Gudang vs Cabang) & Lot Siap Jual',
      url: `${apiOrigin}/api/integration/fg-stock`,
      badgeCls: 'bg-[#D1FAE5] text-[#065F46] border-[#10B981]/40',
    },
    {
      key: 'lot-detail',
      method: 'GET',
      label: 'Cek Barcode Barang & Riwayat SPK',
      url: `${apiOrigin}/api/integration/lot/:serial_number`,
      badgeCls: 'bg-[#CCFBF1] text-[#115E59] border-[#14B8A6]/40',
    },
    {
      key: 'sales-deduct',
      method: 'POST',
      label: 'Potong Stok Terjual & Catat Riwayat (MB51)',
      url: `${apiOrigin}/api/integration/sales-deduct`,
      badgeCls: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/50',
      body: SAMPLE_DEDUCT_BODY,
    },
  ];

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify?.('success', 'Berhasil! URL sudah disalin');
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      onNotify?.('error', 'Gagal menyalin ke clipboard');
    }
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col gap-3">
      {/* Compact Top Integration Bar */}
      <div className="card-panel flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="h-2 w-2 rounded-full bg-[#059669]" />
          <span className="font-mono font-medium text-[#475569]">megah-erp.vercel.app</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowApiModal(true)}
            className="btn-secondary h-9 px-3.5 text-xs"
          >
            <Code2 className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Info API Integrasi</span>
          </button>

          <a
            href={SALES_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary h-9 px-3.5 text-xs"
          >
            <span>Buka di Tab Baru</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Full Embedded Sales & Order Management Portal */}
      <div className="card-panel flex-1 overflow-hidden bg-white">
        <iframe
          src={SALES_PORTAL_URL}
          title="Portal Sales & Order Management PT Megah Abadi"
          className="h-full w-full border-0"
          allow="clipboard-read; clipboard-write"
        />
      </div>

      {/* Compact Modal Info API Integrasi */}
      {showApiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E293B]/35 p-4 backdrop-blur-[1px]"
          onClick={() => setShowApiModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-[#DFDBD2] bg-[#FDFCFA] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DFDBD2] px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#CCFBF1] bg-[#F0FDFA] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F766E]">
                  API
                </span>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Endpoint Integrasi Gudang &rarr; Portal Sales
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowApiModal(false)}
                className="rounded-lg p-1.5 text-[#475569] transition hover:bg-[#F4F1EA]/75 hover:text-[#0F172A]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              {endpoints.map((ep) => (
                <div
                  key={ep.key}
                  className="rounded-xl border border-[#DFDBD2] bg-[#F4F1EA]/75 p-3.5"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${ep.badgeCls}`}
                      >
                        {ep.method}
                      </span>
                      <span className="text-xs font-semibold text-[#0F172A]">{ep.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(ep.key, ep.url)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DFDBD2] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] transition hover:bg-[#F0FDFA] hover:text-[#0F766E]"
                    >
                      {copiedKey === ep.key ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#065F46]" />
                          <span className="text-[#065F46]">Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-lg bg-white px-3 py-2 font-mono text-xs text-[#0F172A] ring-1 ring-[#DFDBD2]">
                    {ep.url}
                  </div>

                  {ep.body && (
                    <div className="mt-2.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#475569]">
                          Contoh JSON Body
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${ep.key}-body`, ep.body)}
                          className="font-mono text-[11px] font-semibold text-[#0F766E] hover:underline"
                        >
                          {copiedKey === `${ep.key}-body` ? 'Disalin' : 'Salin JSON'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-xl bg-[#1E293B] p-3 font-mono text-xs text-slate-100">
                        {ep.body}
                      </pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
