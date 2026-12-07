import { useEffect, useState, useMemo } from 'react';
import { authApi } from '../services/api';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../store';
import { useToast } from '../services/toast';

export default function CreerRestaurantPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const navigate = useNavigate();
  const toast = useToast();

  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    nom: '', adresse: '', telephone: '', devise: '€',
    typeAbonnement: 'TRIAL', dureeJours: '30',
    adminNom: '', adminTelephone: '', adminMotDePasse: '',
  });
  const [zones, setZones] = useState<{ nom: string; coefficient: string }[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (user?.role !== 'SUPER_ADMIN') { navigate('/'); return; }
    authApi.getModules().then(({ data }) => {
      setModules(data || []);
      setSelectedIds(new Set((data || []).map((m: any) => m.id)));
    }).catch(() => {});
  }, [user, navigate]);

  const moduleCategories = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    for (const m of modules) {
      const cat = m.categorie || 'Général';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(m);
    }
    const cats = Object.keys(grouped).sort();
    // Pousser "Général" à la fin
    const genIdx = cats.indexOf('Général');
    if (genIdx >= 0) { cats.splice(genIdx, 1); cats.push('Général'); }
    return cats.map(c => ({ nom: c, modules: grouped[c] }));
  }, [modules]);

  const toggle = (id: number) => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const selectAll = () => setSelectedIds(new Set(modules.map(m => m.id)));
  const deselectAll = () => setSelectedIds(new Set());

  const addZone = () => setZones([...zones, { nom: '', coefficient: '1.0' }]);
  const removeZone = (idx: number) => setZones(zones.filter((_, i) => i !== idx));
  const updateZone = (idx: number, field: string, value: string) => {
    const updated = [...zones];
    (updated[idx] as any)[field] = value;
    setZones(updated);
  };

  const handleSubmit = async () => {
    if (!form.nom || !form.adresse || !form.adminNom || !form.adminTelephone || !form.adminMotDePasse) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }
    if (form.adminMotDePasse.length < 4) {
      toast.error('Mot de passe admin : 4 caractères minimum');
      return;
    }
    setLoading(true);
    try {
      const zonesData = zones.filter(z => z.nom.trim()).map(z => ({ nom: z.nom.trim(), coefficient: parseFloat(z.coefficient) || 1.0 }));
      const { data } = await authApi.creerRestaurant({
        ...form,
        dureeJours: parseInt(form.dureeJours),
        moduleIds: Array.from(selectedIds),
        zones: zonesData,
      });
      toast.success(`Restaurant "${data.restaurant?.nom}" créé ! Admin: ${data.admin?.nom} · Zones: ${data.zones?.length || 0}`);
      navigate('/super/codes');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Erreur'); }
    finally { setLoading(false); }
  };

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div className="p-6">
        <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-100 text-center">
          <span className="text-4xl block mb-4">🔐</span>
          <p className="text-gray-500 font-semibold">Réservé au Super Admin</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 animate-fadeIn max-w-2xl">
      <h1 className="text-2xl font-extrabold text-gray-800 mb-6">🏪 Créer un Restaurant</h1>

      {/* Section 1 : Restaurant */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <h3 className="font-bold text-gray-800 mb-4">📋 Informations du restaurant</h3>
        <label className="block text-sm font-semibold text-gray-600 mb-1.5">Nom *</label>
        <input value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })}
          placeholder="Ex: Le Gourmet" className="w-full h-11 bg-gray-50 border rounded-xl px-4 mb-4 focus:outline-none focus:border-orange-400" />
        <label className="block text-sm font-semibold text-gray-600 mb-1.5">Adresse *</label>
        <textarea value={form.adresse} onChange={e => setForm({ ...form, adresse: e.target.value })}
          placeholder="Adresse complète..." className="w-full h-20 bg-gray-50 border rounded-xl px-4 py-3 mb-4 resize-none focus:outline-none focus:border-orange-400" />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-600 mb-1.5">Téléphone</label>
            <input value={form.telephone} onChange={e => setForm({ ...form, telephone: e.target.value })}
              placeholder="+225..." className="w-full h-11 bg-gray-50 border rounded-xl px-4 focus:outline-none focus:border-orange-400" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-600 mb-1.5">Devise</label>
            <select value={form.devise} onChange={e => setForm({ ...form, devise: e.target.value })}
              className="w-full h-11 bg-gray-50 border rounded-xl px-4 cursor-pointer focus:outline-none focus:border-orange-400">
              <option value="€">€ (Euro)</option>
              <option value="FCFA">FCFA</option>
              <option value="$">$ (Dollar)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Section 2 : Abonnement */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <h3 className="font-bold text-gray-800 mb-4">⭐ Abonnement initial</h3>
        <label className="block text-sm font-semibold text-gray-600 mb-2">Type</label>
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { v: 'TRIAL', l: '🆓 Essai gratuit' },
            { v: 'MENSUEL', l: '📅 Mensuel' },
            { v: 'TRIMESTRIEL', l: '⭐ Trimestriel' },
            { v: 'ANNUEL', l: '👑 Annuel' },
          ].map(t => (
            <button key={t.v} onClick={() => setForm({ ...form, typeAbonnement: t.v })}
              className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${form.typeAbonnement === t.v ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {t.l}
            </button>
          ))}
        </div>
        <label className="block text-sm font-semibold text-gray-600 mb-2">Durée</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {['30', '90', '365', '730'].map(d => (
            <button key={d} onClick={() => setForm({ ...form, dureeJours: d })}
              className={`px-3 py-1.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${form.dureeJours === d ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {d === '30' ? '30 j' : d === '90' ? '3 mois' : d === '365' ? '1 an' : '2 ans'}
            </button>
          ))}
        </div>
        <input type="number" value={form.dureeJours} onChange={e => setForm({ ...form, dureeJours: e.target.value })}
          placeholder="Durée personnalisée (jours)" className="w-full h-11 bg-gray-50 border rounded-xl px-4 text-sm focus:outline-none focus:border-orange-400" />
      </div>

      {/* Section 3 : Admin */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <h3 className="font-bold text-gray-800 mb-4">👤 Administrateur du restaurant</h3>
        <label className="block text-sm font-semibold text-gray-600 mb-1.5">Nom complet *</label>
        <input value={form.adminNom} onChange={e => setForm({ ...form, adminNom: e.target.value })}
          placeholder="Ex: Jean Kouadio" className="w-full h-11 bg-gray-50 border rounded-xl px-4 mb-4 focus:outline-none focus:border-orange-400" />
        <label className="block text-sm font-semibold text-gray-600 mb-1.5">Téléphone *</label>
        <input value={form.adminTelephone} onChange={e => setForm({ ...form, adminTelephone: e.target.value })}
          placeholder="+225..." className="w-full h-11 bg-gray-50 border rounded-xl px-4 mb-4 focus:outline-none focus:border-orange-400" />
        <label className="block text-sm font-semibold text-gray-600 mb-1.5">Mot de passe *</label>
        <input type="password" value={form.adminMotDePasse} onChange={e => setForm({ ...form, adminMotDePasse: e.target.value })}
          placeholder="4 caractères minimum" className="w-full h-11 bg-gray-50 border rounded-xl px-4 mb-4 focus:outline-none focus:border-orange-400" />
      </div>

      {/* Section 3.5 : Zones tarifaires */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-800">🏷️ Zones tarifaires ({zones.length})</h3>
          <button onClick={addZone} className="px-3 py-1.5 bg-orange-100 text-orange-600 rounded-lg text-xs font-semibold cursor-pointer hover:bg-orange-200">+ Ajouter une zone</button>
        </div>
        <p className="text-xs text-gray-400 mb-3">Définissez les zones de tarification (ex: VIP x1.5, Terrasse x1.2). Laissez vide si pas de zones.</p>
        {zones.length > 0 && (
          <div className="space-y-3">
            {zones.map((z, idx) => (
              <div key={idx} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                <input
                  value={z.nom} onChange={e => updateZone(idx, 'nom', e.target.value)}
                  placeholder="Nom (ex: VIP)"
                  className="flex-1 h-10 bg-white border rounded-lg px-3 text-sm focus:outline-none focus:border-orange-400"
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">x</span>
                  <input
                    type="number" step="0.1" min="0.5" max="5"
                    value={z.coefficient} onChange={e => updateZone(idx, 'coefficient', e.target.value)}
                    className="w-20 h-10 bg-white border rounded-lg px-3 text-sm text-center focus:outline-none focus:border-orange-400"
                  />
                </div>
                <button onClick={() => removeZone(idx)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-50 text-red-400 cursor-pointer hover:bg-red-100 text-sm">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 4 : Modules */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-800">🧩 Modules ({selectedIds.size}/{modules.length})</h3>
          <div className="flex gap-2">
            <button onClick={selectAll} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-semibold cursor-pointer hover:bg-gray-200">Tout</button>
            <button onClick={deselectAll} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-semibold cursor-pointer hover:bg-gray-200">Aucun</button>
          </div>
        </div>
        <div className="space-y-4">
          {moduleCategories.map(cat => (
            <div key={cat.nom}>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">{cat.nom}</p>
              <div className="grid grid-cols-2 gap-2">
                {cat.modules.map((m: any) => (
                  <button key={m.id} onClick={() => toggle(m.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl text-left text-sm cursor-pointer transition-colors ${selectedIds.has(m.id) ? 'bg-orange-50 border border-orange-300' : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'}`}>
                    <span>{m.icon || '📌'}</span>
                    <span className="font-semibold text-gray-700 text-xs">{m.nom}</span>
                    <span className="ml-auto">{selectedIds.has(m.id) ? '✅' : '⬜'}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <button onClick={handleSubmit} disabled={loading}
        className="w-full py-3 bg-green-500 text-white rounded-xl font-bold cursor-pointer hover:bg-green-600 disabled:opacity-60 transition-colors">
        {loading ? 'Création...' : '🏪 Créer le restaurant'}
      </button>
    </div>
  );
}
