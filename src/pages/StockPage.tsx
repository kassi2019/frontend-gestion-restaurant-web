import { useEffect, useState, useMemo } from 'react';
import { menuApi } from '../services/api';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { useToast } from '../services/toast';

export default function StockPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const toast = useToast();
  const isAllowed = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [menus, setMenus] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStock, setEditStock] = useState('');

  const load = async () => {
    try {
      const { data } = await menuApi.getStocks();
      setMenus(data || []);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    menus.forEach(m => { if (m.categorie?.nom) cats.add(m.categorie.nom); });
    return Array.from(cats).sort();
  }, [menus]);

  const filtered = useMemo(() => {
    return menus.filter(m => {
      if (selectedCat && m.categorie?.nom !== selectedCat) return false;
      if (search && !m.nom.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [menus, selectedCat, search]);

  const stats = useMemo(() => {
    const enStock = menus.filter(m => m.stock > 0).length;
    const epuises = menus.filter(m => m.stock === 0).length;
    const illimites = menus.filter(m => m.stock === -1).length;
    return { enStock, epuises, illimites };
  }, [menus]);

  const startEdit = (m: any) => {
    setEditingId(m.id);
    setEditStock(m.stock === -1 ? '' : String(m.stock));
  };

  const saveStock = async (id: number) => {
    const val = editStock.trim() === '' ? -1 : parseInt(editStock);
    if (isNaN(val)) return;
    try {
      await menuApi.updateStock(id, val);
      toast.success('Stock mis à jour');
      setEditingId(null);
      load();
    } catch (err: any) { toast.error(err.response?.data?.message || 'Erreur'); }
  };

  const stockColor = (s: number) => {
    if (s === -1) return 'bg-gray-100 text-gray-600';
    if (s === 0) return 'bg-red-100 text-red-700';
    if (s <= 5) return 'bg-amber-100 text-amber-700';
    return 'bg-green-100 text-green-700';
  };

  const stockLabel = (s: number) => {
    if (s === -1) return '♾️ Illimité';
    if (s === 0) return '❌ Épuisé';
    return `${s} dispo`;
  };

  if (!isAllowed) {
    return (
      <div className="p-6">
        <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-100 text-center">
          <span className="text-4xl block mb-4">🔐</span>
          <p className="text-gray-500 font-semibold">Réservé à l'administrateur</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 animate-fadeIn max-w-3xl">
      <h1 className="text-2xl font-extrabold text-gray-800 mb-6">📦 Gestion du Stock</h1>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-green-50 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-green-600">{stats.enStock}</p>
          <p className="text-xs text-gray-500">En stock</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-red-600">{stats.epuises}</p>
          <p className="text-xs text-gray-500">Épuisés</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-4 text-center">
          <p className="text-2xl font-extrabold text-gray-600">{stats.illimites}</p>
          <p className="text-xs text-gray-500">Illimités</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex gap-3 mb-4">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍 Rechercher un plat..."
          className="flex-1 h-10 bg-white border rounded-xl px-4 text-sm focus:outline-none focus:border-orange-400"
        />
        <select
          value={selectedCat} onChange={e => setSelectedCat(e.target.value)}
          className="h-10 bg-white border rounded-xl px-4 text-sm cursor-pointer focus:outline-none focus:border-orange-400"
        >
          <option value="">Toutes catégories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-500 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(m => (
            <div key={m.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 truncate">{m.nom}</p>
                <p className="text-xs text-gray-400">{m.categorie?.nom || '—'}</p>
              </div>
              <div className="flex items-center gap-3 ml-4">
                {editingId === m.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number" value={editStock}
                      onChange={e => setEditStock(e.target.value)}
                      placeholder="∞"
                      className="w-20 h-9 bg-gray-50 border rounded-lg px-2 text-sm text-center focus:outline-none focus:border-orange-400"
                      autoFocus
                      onKeyDown={e => { if (e.key === 'Enter') saveStock(m.id); if (e.key === 'Escape') setEditingId(null); }}
                    />
                    <button onClick={() => saveStock(m.id)}
                      className="px-3 py-1.5 bg-green-500 text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-green-600">OK</button>
                    <button onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 bg-gray-200 text-gray-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-gray-300">✕</button>
                  </div>
                ) : (
                  <>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${stockColor(m.stock)}`}>
                      {stockLabel(m.stock)}
                    </span>
                    <button onClick={() => startEdit(m)}
                      className="px-3 py-1.5 bg-orange-50 text-orange-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-orange-100">
                      Modifier
                    </button>
                    <button onClick={async () => { try { await menuApi.updateStock(m.id, -1); toast.success('Stock illimité'); load(); } catch {} }}
                      className="px-2 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-bold cursor-pointer hover:bg-gray-200" title="Illimité">♾️</button>
                  </>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-gray-400 py-10">Aucun menu trouvé</p>
          )}
        </div>
      )}
    </div>
  );
}
