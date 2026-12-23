import React, { useEffect, useRef, useState } from 'react';
import { Camera, Printer, ScanLine, X } from 'lucide-react';
import { procPath } from '../api/client';

export function BarcodePrintModal({ code, label, onClose }: { code: string; label?: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm text-slate-800">Cetak Barcode Code-128</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div id="printable-barcode" className="border border-dashed border-slate-300 rounded p-4 text-center bg-white">
          <div className="text-[11px] font-semibold text-slate-600 mb-1">PT MEGAH ABADI</div>
          <img src={procPath(`/api/barcode/${encodeURIComponent(code)}.svg`)} alt={code} className="mx-auto max-h-24" />
          <div className="text-xs font-mono font-bold mt-1">{code}</div>
          {label && <div className="text-[11px] text-slate-500 mt-0.5">{label}</div>}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="sap-btn">Tutup</button>
          <button onClick={() => window.print()} className="sap-btn-primary">
            <Printer className="w-3.5 h-3.5" /> Cetak
          </button>
        </div>
      </div>
    </div>
  );
}

export function BarcodeScannerInput({
  value,
  onChange,
  onScan,
  placeholder = 'Scan USB / ketik barcode lalu Enter...',
}: {
  value: string;
  onChange: (v: string) => void;
  onScan: (code: string) => void;
  placeholder?: string;
}) {
  const [camOpen, setCamOpen] = useState(false);
  const [camErr, setCamErr] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!camOpen) return;
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let active = true;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const Detector = (window as any).BarcodeDetector;
        if (!Detector) {
          setCamErr('Browser ini belum mendukung BarcodeDetector API. Gunakan scanner USB atau input manual.');
          return;
        }
        const detector = new Detector({ formats: ['code_128', 'ean_13', 'qr_code', 'code_39'] });
        const scanLoop = async () => {
          if (!active || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const found = codes[0].rawValue;
              onChange(found);
              onScan(found);
              setCamOpen(false);
              return;
            }
          } catch {
            // retry
          }
          timer = window.setTimeout(scanLoop, 300);
        };
        scanLoop();
      } catch (e: any) {
        setCamErr(e?.message || 'Tidak dapat mengakses kamera perangkat.');
      }
    }
    start();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camOpen]);

  return (
    <>
      <div className="flex gap-1.5 items-center">
        <div className="relative flex-1">
          <ScanLine className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
          <input
            className="sap-input pl-8"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && value.trim()) {
                e.preventDefault();
                onScan(value.trim());
              }
            }}
          />
        </div>
        <button type="button" onClick={() => { setCamErr(''); setCamOpen(true); }} className="sap-btn" title="Kamera Barcode">
          <Camera className="w-3.5 h-3.5" />
        </button>
      </div>
      {camOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-md p-4 w-full max-w-md shadow-xl">
            <div className="flex justify-between items-center mb-2">
              <span className="font-semibold text-sm">Pindai Barcode via Kamera</span>
              <button onClick={() => setCamOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <video ref={videoRef} className="w-full rounded bg-black aspect-video object-cover" />
            {camErr && <p className="text-xs text-red-600 mt-2">{camErr}</p>}
            <p className="text-[11px] text-slate-500 mt-2">Arahkan kamera ke label barcode Code-128 / QR. Mendukung juga scanner USB (keyboard wedge).</p>
          </div>
        </div>
      )}
    </>
  );
}
