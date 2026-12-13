import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { tablesApi } from '../services/api';
import { API_URL } from '../config';
import { useToast } from '../services/toast';

const qrImageUrl = (tableId: number) => `${API_URL}/qr-table-${tableId}.png`;
const zoneDe = (t: any) => t.zoneTarif?.nom || t.zone || 'Sans zone';

export default function QrCodesPage() {
  const toast = useToast();
  const [tables, setTables] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterZone, setFilterZone] = useState('TOUS');

  useEffect(() => {
    tablesApi.getAll()
      .then(({ data }) => {
        const seen = new Set();
        const list = (data || []).filter((t: any) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
        list.sort((a: any, b: any) => String(a.numero).localeCompare(String(b.numero), 'fr', { numeric: true }));
        setTables(list);
      })
      .catch(() => toast.error('Impossible de charger les tables'))
      .finally(() => setLoading(false));
  }, []);

  const zones = useMemo(() => [...new Set(tables.map(zoneDe))], [tables]);
  const filtered = useMemo(
    () => (filterZone === 'TOUS' ? tables : tables.filter(t => zoneDe(t) === filterZone)),
    [tables, filterZone],
  );

  const telecharger = async (t: any) => {
    try {
      const res = await fetch(qrImageUrl(t.id));
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `QR-${zoneDe(t)}-Table-${t.numero}.png`.replace(/[\\/:*?"<>|]/g, '-');
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Téléchargement impossible');
    }
  };

  const imprimer = (liste: any[]) => {
    if (!liste.length) return;
    const w = window.open('', '_blank');
    if (!w) { toast.error('Autorisez les fenêtres pop-up pour imprimer'); return; }
    const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    // Regrouper par zone (Salon privé, Comptoir, Terrasse…) dans l'ordre d'apparition
    const groupes = new Map<string, any[]>();
    liste.forEach(t => { const z = zoneDe(t); if (!groupes.has(z)) groupes.set(z, []); groupes.get(z)!.push(t); });
    const sections = [...groupes.entries()].map(([zone, tablesZone]) => `
      <section>
        <h1>${esc(zone)} <span>(${tablesZone.length} table${tablesZone.length > 1 ? 's' : ''})</span></h1>
        <div class="grille">${tablesZone.map(t => `
          <div class="card">
            <div class="zone">${esc(zone)}</div>
            <h2>Table ${esc(t.numero)}</h2>
            <img src="${qrImageUrl(t.id)}" alt="QR Table ${esc(t.numero)}">
            <p>Scannez pour voir le menu et commander</p>
          </div>`).join('')}
        </div>
      </section>`).join('');
    w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>QR Codes</title>
      <style>
        body{font-family:sans-serif;margin:0;padding:16px}
        section{margin-bottom:24px}
        section h1{font-size:18px;margin:0 0 10px;padding-bottom:4px;border-bottom:2px solid #f97316;break-after:avoid;page-break-after:avoid}
        section h1 span{font-size:13px;font-weight:normal;color:#888}
        .grille{display:flex;flex-wrap:wrap;gap:16px}
        .card{width:220px;border:1px dashed #bbb;border-radius:12px;padding:12px;text-align:center;page-break-inside:avoid;break-inside:avoid}
        .card .zone{display:inline-block;background:#f97316;color:#fff;font-weight:bold;font-size:13px;padding:3px 10px;border-radius:999px;margin-bottom:6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .card h2{margin:0 0 6px;font-size:20px}.card img{width:200px;height:200px}
        .card p{margin:4px 0 0;font-size:11px;color:#666}
      </style></head><body>${sections}</body></html>`);
    w.document.close();
    // Attendre le chargement de toutes les images avant d'imprimer
    const imgs = Array.from(w.document.images);
    Promise.all(imgs.map(img => (img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; }))))
      .then(() => { w.focus(); w.print(); });
  };

  return (
    <div className="p-6 animate-fadeIn">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <Link to="/tables" className="text-sm text-gray-400 hover:text-orange-500">← Tables</Link>
          <h1 className="text-2xl font-extrabold text-gray-800">📱 QR Codes des tables</h1>
          <p className="text-gray-400 text-sm">{filtered.length} QR code(s) — à imprimer et poser sur les tables</p>
        </div>
        <div className="flex gap-3">
          <select value={filterZone} onChange={e => setFilterZone(e.target.value)} className="h-10 bg-white border rounded-xl px-3 text-sm">
            <option value="TOUS">Toutes zones</option>
            {zones.map(z => <option key={z} value={z}>{z}</option>)}
          </select>
          <button onClick={() => imprimer(filtered)} disabled={!filtered.length} className="bg-orange-500 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-orange-600 cursor-pointer shadow-sm disabled:opacity-50">🖨️ Tout imprimer</button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><div className="animate-spin h-8 w-8 border-2 border-orange-500 border-t-transparent rounded-full" /></div>
      ) : filtered.length === 0 ? (
        <p className="text-center text-gray-400 py-10">Aucune table. Créez d'abord vos tables dans la page Tables.</p>
      ) : (
        <div>
          {zones.filter(z => filterZone === 'TOUS' || z === filterZone).map(zone => {
            const tablesZone = filtered.filter(t => zoneDe(t) === zone);
            return (
              <div key={zone} className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-700">🏷️ {zone} <span className="text-gray-400 font-normal text-sm">({tablesZone.length})</span></h3>
                  <button onClick={() => imprimer(tablesZone)} className="text-xs px-3 py-1.5 rounded-lg bg-orange-50 text-orange-600 hover:bg-orange-100 font-semibold cursor-pointer">🖨️ Imprimer cette zone</button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {tablesZone.map(t => (
                    <div key={t.id} className="bg-white rounded-2xl p-4 border-2 border-gray-100 text-center">
                      <span className="inline-block bg-orange-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full mb-1">{zone}</span>
                      <h3 className="font-extrabold text-lg text-gray-800">Table {t.numero}</h3>
                      <img src={qrImageUrl(t.id)} alt={`QR Table ${t.numero}`} className="w-full max-w-[180px] aspect-square mx-auto mt-2" loading="lazy" />
                      <div className="flex justify-center gap-2 mt-3 pt-2 border-t border-gray-100">
                        <button onClick={() => telecharger(t)} className="text-xs px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 cursor-pointer">⬇️ PNG</button>
                        <button onClick={() => imprimer([t])} className="text-xs px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 cursor-pointer">🖨️ Imprimer</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
