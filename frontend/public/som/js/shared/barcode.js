/* Shared: barcode / QR reading from images and QR labels for FG serials */
const ZX = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
const QRG = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
// read a barcode / QR code from an uploaded image (QR, Code 128, Code 39, EAN…)
async function decodeImage(f) {
  if (!/^image\//.test(f.type)) throw new Error('Upload a photo or screenshot (JPG / PNG) of the barcode');
  await lib(ZX);
  const hints = new Map(); hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  const rd = new ZXing.BrowserMultiFormatReader(hints), u = URL.createObjectURL(f);
  try { return (await rd.decodeFromImageUrl(u)).getText().trim(); }
  catch (e) { throw new Error('No barcode found in the image: use a sharper, well-lit photo with the whole code visible'); }
  finally { URL.revokeObjectURL(u); try { rd.reset(); } catch (e) {} }
}
async function onScanUpload(t) {
  const f = t.files && t.files[0], k = t.dataset.scanup; t.value = ''; if (!f) return;
  toast('Reading barcode…');
  let code; try { code = await decodeImage(f); } catch (e) { return toast(e.message, true); }
  toast('Barcode read: ' + code);
  if (k === 'pick') return pickScan(D.dos.find(x => x.id === state.id), code);
  if (k === 'pos') return scanToCart(code);
  if (k === 'trace') { state.q = code; return render(); }
}
// QR label (PNG) for an FG serial: printed and attached to the item, or uploaded back to test the scanner
async function qrLabel(id) {
  const s = ser(id); if (!s) return toast('Serial not found', true);
  try { await lib(QRG); } catch (e) { return toast(e.message, true); }
  const q = qrcode(0, 'M'); q.addData(s.id); q.make();
  const n = q.getModuleCount(), cell = 10, qs = n * cell;
  const t1 = item(s.item).name, t2 = `${s.kadar} · ${gr(s.berat)}`;
  const m = document.createElement('canvas').getContext('2d'); m.font = '20px sans-serif';
  const W = Math.max(qs + 80, Math.ceil(m.measureText(t1).width) + 60), H = qs + 176, ox = (W - qs) / 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(ox + k * cell, 40 + r * cell, cell, cell);
  x.textAlign = 'center'; x.font = 'bold 26px sans-serif'; x.fillText(s.id, W / 2, qs + 80);
  x.font = '20px sans-serif'; x.fillText(t1, W / 2, qs + 110); x.fillText(t2, W / 2, qs + 136);
  x.font = '14px sans-serif'; x.fillStyle = '#666'; x.fillText(COMPANY.name, W / 2, qs + 160);
  c.toBlob(b => { dl(b, `label-${s.id}.png`); toast('QR label downloaded: upload it with "Upload barcode" to scan'); }, 'image/png');
}
