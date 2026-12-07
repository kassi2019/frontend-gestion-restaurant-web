import { useEffect, useState, useCallback, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../store';
import { statistiquesApi, commandesApi, authApi, tablesApi, planningApi } from '../services/api';
import { onNewCommande, onCommandeStatusChange } from '../services/socket';

// ── Palette sauge douce (Fond #F1F5F0, Bouton #527C68, Texte #293B31) ──
type Tone = 'orange' | 'green' | 'navy' | 'sky' | 'red';
// [fond pastel, pastille d'icône, couleur de la valeur]
const TONES: Record<Tone, [string, string, string]> = {
  orange: ['from-[#E7F0EA] to-[#D6E6DC]', 'bg-[#527C68]/15', 'text-[#476C5A]'],
  green:  ['from-[#EAF3E6] to-[#D9E9D2]', 'bg-[#5F8F5A]/15', 'text-[#4E7A4A]'],
  navy:   ['from-[#E9EEEA] to-[#DCE3DE]', 'bg-[#293B31]/10', 'text-[#293B31]'],
  sky:    ['from-[#E6F1EF] to-[#D3E6E2]', 'bg-[#5A8C84]/15', 'text-[#4A7770]'],
  red:    ['from-[#FBECEC] to-[#F6DCDC]', 'bg-[#D93C44]/12', 'text-[#C2414A]'],
};

function StatCard({ label, value, icon, tone, onClick }: { label: string; value: any; icon: string; tone: Tone; onClick?: () => void }) {
  const [bg, pill, valueCls] = TONES[tone];
  return (
    <div onClick={onClick}
      className={`relative overflow-hidden rounded-2xl p-5 text-[#293B31] bg-gradient-to-br ${bg} ring-1 ring-white/70 shadow-[0_6px_20px_-10px_rgba(41,59,49,0.18)] transition-all duration-200 ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_10px_26px_-10px_rgba(41,59,49,0.22)]' : ''}`}>
      <div className="absolute -right-6 -top-8 w-28 h-28 rounded-full bg-white/40 pointer-events-none" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#293B31]/70">{label}</p>
          <p className={`text-3xl font-extrabold mt-2 tracking-tight truncate ${valueCls}`}>{value}</p>
        </div>
        <span className={`w-12 h-12 shrink-0 rounded-xl ${pill} flex items-center justify-center text-2xl`}>{icon}</span>
      </div>
    </div>
  );
}

function Hero({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 mb-8 text-[#293B31] ring-1 ring-white/70 shadow-[0_8px_28px_-14px_rgba(41,59,49,0.2)]"
      style={{ background: 'linear-gradient(115deg, #F7FAF7 0%, #E7F0EA 45%, #D3E3D8 100%)' }}>
      {/* Halos et cercles décoratifs doux */}
      <div className="absolute -right-14 -top-24 w-64 h-64 rounded-full bg-[#A9CDB9]/35 blur-2xl pointer-events-none" />
      <div className="absolute right-44 -bottom-16 w-28 h-28 rounded-full border border-[#527C68]/15 pointer-events-none" />
      <div className="absolute right-24 bottom-6 w-10 h-10 rounded-full bg-white/60 pointer-events-none" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#527C68] first-letter:uppercase">{today}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{title}</h1>
          {subtitle && <p className="text-[#293B31]/65 text-sm mt-1">{subtitle}</p>}
        </div>
        {children && <div className="flex gap-2">{children}</div>}
      </div>
    </div>
  );
}

const CARD = 'bg-white rounded-2xl p-6 border border-[#E1E9E3] shadow-[0_6px_24px_-14px_rgba(41,59,49,0.18)]';

export default function DashboardPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const navigate = useNavigate();
  const role = user?.role;
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const [stats, setStats] = useState<any>(null);
  const [adminStats, setAdminStats] = useState<any>(null);
  const [latestCommands, setLatest] = useState<any[]>([]);
  const [myTables, setMyTables] = useState<any[]>([]);
  const [myPlanning, setMyPlanning] = useState<any[]>([]);

  // SUPER_ADMIN : états additionnels
  const [paiementsAttente, setPaiementsAttente] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [planForm, setPlanForm] = useState({ nom: '', dureeJours: '30', prix: '5000' });
  const [planSaving, setPlanSaving] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      if (isSuperAdmin) {
        const { data } = await authApi.getDashboard();
        setAdminStats(data);
        // Charger aussi les paiements en attente et les plans
        try {
          const [pRes, plRes] = await Promise.all([
            authApi.getPaiementsEnAttente(),
            authApi.getAllPlans(),
          ]);
          setPaiementsAttente(pRes.data || []);
          setPlans(plRes.data || []);
        } catch {}
      } else if (role === 'ADMIN' || role === 'MANAGER') {
        const { data } = await statistiquesApi.getDashboard();
        setStats(data);
      }
    } catch {}
  }, [role, isSuperAdmin]);

  const loadRoleData = useCallback(async () => {
    try {
      if (role === 'SERVEUR') {
        const [cmdRes, tableRes] = await Promise.all([
          commandesApi.getByServeur(),
          tablesApi.getAll(),
        ]);
        setLatest((cmdRes.data || []).slice(0, 8));
        // Filtrer les tables assignées à ce serveur
        const allTables = tableRes.data || [];
        setMyTables(allTables.filter((t: any) => t.serveurId === user?.id));
      } else if (role === 'CUISINE' || role === 'BAR') {
        const apiCall = role === 'CUISINE' ? commandesApi.getByCuisine : commandesApi.getByBar;
        const { data } = await apiCall();
        setLatest(data || []);
      } else if (role === 'CAISSIER') {
        const { data } = await statistiquesApi.getDashboard();
        setStats(data);
      }
      // Planning du jour pour serveur, cuisine, bar, caissier
      if (['SERVEUR', 'CUISINE', 'BAR', 'CAISSIER'].includes(role || '')) {
        try {
          const { data } = await planningApi.getMine();
          const today = new Date().toLocaleDateString('fr-FR');
          setMyPlanning((data || []).filter((p: any) =>
            new Date(p.jour).toLocaleDateString('fr-FR') === today
          ));
        } catch {}
      }
    } catch {}
  }, [role, user?.id]);

  useEffect(() => {
    loadStats();
    loadRoleData();
    const u1 = onNewCommande(() => { loadStats(); loadRoleData(); });
    const u2 = onCommandeStatusChange(() => { loadStats(); loadRoleData(); });
    return () => { u1(); u2(); };
  }, [loadStats, loadRoleData]);

  const format = (n: any) => parseFloat(n || 0).toFixed(2);
  const d = user?.devise || '€';

  const statutColor = (s: string) => {
    const map: Record<string, string> = {
      EN_ATTENTE: 'bg-gray-100 text-[#293B31]', VALIDEE: 'bg-blue-100 text-blue-700',
      EN_PREPARATION: 'bg-amber-100 text-amber-700', PRETE: 'bg-green-100 text-green-700',
      SERVIE: 'bg-teal-100 text-teal-700', PAYEE: 'bg-purple-100 text-purple-700', ANNULEE: 'bg-red-100 text-red-700',
    };
    return map[s] || 'bg-gray-100';
  };

  const formatTime = (d: string) => {
    try { return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); } catch { return d; }
  };

  // Gestion des plans (Super Admin)
  const openNewPlan = () => { setEditingPlan(null); setPlanForm({ nom: '', dureeJours: '30', prix: '5000' }); setShowPlanForm(true); };
  const openEditPlan = (p: any) => { setEditingPlan(p); setPlanForm({ nom: p.nom, dureeJours: String(p.dureeJours || 30), prix: String(p.prix || 5000) }); setShowPlanForm(true); };
  const handleSavePlan = async () => {
    if (!planForm.nom || !planForm.dureeJours || !planForm.prix) return;
    setPlanSaving(true);
    try {
      if (editingPlan) {
        await authApi.updatePlan(editingPlan.id, { nom: planForm.nom, dureeJours: parseInt(planForm.dureeJours), prix: parseFloat(planForm.prix) });
      } else {
        await authApi.createPlan({ nom: planForm.nom, dureeJours: parseInt(planForm.dureeJours), prix: parseFloat(planForm.prix) });
      }
      setShowPlanForm(false);
      const { data } = await authApi.getAllPlans();
      setPlans(data || []);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de l\'enregistrement du plan');
    } finally { setPlanSaving(false); }
  };
  const handleDeletePlan = async (p: any) => {
    if (!window.confirm(`Désactiver le plan "${p.nom}" ?`)) return;
    try {
      await authApi.deletePlan(p.id);
      const { data } = await authApi.getAllPlans();
      setPlans(data || []);
    } catch {}
  };

  // Raccourci pour rafraîchir les données super admin
  const refreshSuperAdmin = () => { loadStats(); };

  // ====== SUPER ADMIN ======
  if (isSuperAdmin && adminStats) {
    return (
      <div className="p-6 animate-fadeIn">
        <Hero title="📊 Super Administration" subtitle={`${adminStats.totalRestos} restaurants`}>
          <button onClick={() => navigate('/super/codes')} className="bg-white text-[#476C5A] px-4 py-2 rounded-xl text-sm font-bold cursor-pointer shadow-sm ring-1 ring-[#527C68]/15 hover:shadow-md hover:-translate-y-0.5 transition-all">
            🔑 Générer codes
          </button>
          <button onClick={refreshSuperAdmin} className="bg-white/20 ring-1 ring-white/30 text-white px-3 py-2 rounded-xl text-sm cursor-pointer hover:bg-white/30 transition-colors" title="Rafraîchir">
            🔄
          </button>
        </Hero>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total restos" value={adminStats.totalRestos} icon="🏪" tone="navy" />
          <StatCard label="En règle" value={adminStats.restosValides} icon="✅" tone="green" />
          <StatCard label="En essai" value={adminStats.restosEssai} icon="🆓" tone="orange" />
          <StatCard label="Expirés" value={adminStats.restosExpires} icon="⏰" tone="red" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Paiements en attente */}
          <div className={CARD}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#293B31]">💳 Paiements en attente</h3>
              {paiementsAttente.length > 0 && (
                <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-full">{paiementsAttente.length}</span>
              )}
            </div>
            {paiementsAttente.length > 0 ? (
              <div className="space-y-3">
                {paiementsAttente.slice(0, 5).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between py-2 border-b border-[#E4ECE6] last:border-0">
                    <div>
                      <p className="font-semibold text-sm text-[#293B31]">{p.restaurant?.nom || '—'}</p>
                      <p className="text-xs text-gray-400">{p.plan?.nom} · {p.dureeJours}j</p>
                    </div>
                    <p className="font-bold text-sm text-amber-600">{Number(p.montant).toLocaleString('fr-FR')} F</p>
                  </div>
                ))}
                {paiementsAttente.length > 5 && (
                  <button onClick={() => navigate('/super/codes')} className="text-sm text-[#527C68] font-semibold cursor-pointer hover:underline">
                    Voir les {paiementsAttente.length} paiements →
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">Aucun paiement en attente</p>
            )}
          </div>

          {/* Codes d'activation */}
          <div className={CARD}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#293B31]">🔑 Codes d'activation</h3>
              <button onClick={() => navigate('/super/codes')} className="bg-[#527C68] hover:bg-[#476C5A] text-white px-4 py-2 rounded-xl text-sm font-bold cursor-pointer shadow-sm shadow-[#527C68]/20 hover:shadow-md transition-all">+ Générer</button>
            </div>
            <div className="flex gap-4">
              <div className="bg-green-50 rounded-xl p-4 flex-1 text-center"><p className="text-2xl font-extrabold text-green-600">{adminStats.codes?.dispo ?? '—'}</p><p className="text-xs text-gray-500">Disponibles</p></div>
              <div className="bg-red-50 rounded-xl p-4 flex-1 text-center"><p className="text-2xl font-extrabold text-red-600">{adminStats.codes?.utilises ?? '—'}</p><p className="text-xs text-gray-500">Utilisés</p></div>
              <div className="bg-gray-50 rounded-xl p-4 flex-1 text-center"><p className="text-2xl font-extrabold text-gray-600">{adminStats.codes?.total ?? '—'}</p><p className="text-xs text-gray-500">Total</p></div>
            </div>
          </div>
        </div>

        {/* Plans d'abonnement */}
        <div className={`${CARD} mb-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-[#293B31]">💎 Plans d'abonnement</h3>
            <button onClick={openNewPlan} className="bg-[#293B31] hover:bg-[#3A5A4A] text-white px-4 py-2 rounded-xl text-sm font-bold cursor-pointer shadow-md shadow-[#293B31]/25 hover:shadow-lg transition-all">+ Plan</button>
          </div>
          {plans.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Aucun plan configuré</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {plans.map((p: any) => (
                <div key={p.id} className={`rounded-xl p-4 border ${p.actif ? 'bg-gray-50 border-gray-200' : 'bg-red-50 border-red-200 opacity-60'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-bold text-[#293B31]">{p.nom}</p>
                    <div className="flex gap-1">
                      <button onClick={() => openEditPlan(p)} className="text-sm cursor-pointer hover:scale-110 transition-transform" title="Modifier">✏️</button>
                      {p.actif && <button onClick={() => handleDeletePlan(p)} className="text-sm cursor-pointer hover:scale-110 transition-transform" title="Désactiver">🗑</button>}
                    </div>
                  </div>
                  <p className="text-xl font-extrabold text-[#527C68]">{Number(p.prix).toLocaleString('fr-FR')} F</p>
                  <p className="text-xs text-gray-400">{p.dureeJours} jours</p>
                  {!p.actif && <span className="text-xs text-red-500 font-bold">Inactif</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Restaurants */}
        <div className={CARD}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-[#293B31]">🏪 Restaurants</h3>
            <button onClick={() => navigate('/super/creer-restaurant')} className="bg-[#3E6B55] hover:bg-[#335A47] text-white px-4 py-2 rounded-xl text-sm font-bold cursor-pointer shadow-md shadow-[#3E6B55]/30 hover:shadow-lg transition-all">+ Nouveau Restaurant</button>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {adminStats.restaurants?.map((r: any) => (
              <div key={r.id} className="flex items-center justify-between py-3 border-b border-[#E4ECE6] hover:bg-[#F1F5F0] px-3 rounded-lg transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-[#293B31]">{r.nom}</p>
                  <p className="text-xs text-gray-400">{r._count?.utilisateurs || 0} utilisateurs</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${r.typeAbonnement === 'TRIAL' ? 'bg-amber-100 text-amber-700' : r.typeAbonnement === 'ANNUEL' ? 'bg-purple-100 text-purple-700' : r.typeAbonnement === 'TRIMESTRIEL' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>{r.typeAbonnement}</span>
                    <p className="text-xs text-gray-400 mt-0.5">expire {r.dateFinAbonnement ? new Date(r.dateFinAbonnement).toLocaleDateString('fr-FR') : '—'}</p>
                  </div>
                  <button
                    onClick={() => navigate(`/super/codes?restaurantId=${r.id}&restaurantNom=${encodeURIComponent(r.nom)}`)}
                    className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-lg font-semibold cursor-pointer hover:bg-gray-200 transition-colors"
                    title="Gérer les codes et l'historique"
                  >📋 Détails</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal Plan */}
        {showPlanForm && (
          <div className="modal-overlay fixed inset-0 flex items-center justify-center z-50 p-4" onClick={() => setShowPlanForm(false)}>
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md animate-slideUp" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-bold text-[#293B31] mb-4">{editingPlan ? '✏️ Modifier le plan' : '💎 Nouveau plan'}</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Nom</label>
                  <input type="text" value={planForm.nom} onChange={e => setPlanForm({ ...planForm, nom: e.target.value })}
                    placeholder="Ex: Mensuel" className="w-full h-11 bg-[#F7FAF7] border border-[#D3DED6] rounded-xl px-4 text-[#293B31] focus:outline-none focus:border-[#527C68]" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Durée (jours)</label>
                  <input type="number" value={planForm.dureeJours} onChange={e => setPlanForm({ ...planForm, dureeJours: e.target.value })}
                    className="w-full h-11 bg-[#F7FAF7] border border-[#D3DED6] rounded-xl px-4 text-[#293B31] focus:outline-none focus:border-[#527C68]" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-600 mb-1">Prix (FCFA)</label>
                  <input type="number" value={planForm.prix} onChange={e => setPlanForm({ ...planForm, prix: e.target.value })}
                    className="w-full h-11 bg-[#F7FAF7] border border-[#D3DED6] rounded-xl px-4 text-[#293B31] focus:outline-none focus:border-[#527C68]" />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={handleSavePlan} disabled={planSaving}
                  className="flex-1 h-11 bg-[#293B31] hover:bg-[#3A5A4A] text-white font-bold rounded-xl hover:shadow-lg disabled:opacity-60 cursor-pointer transition-colors">
                  {planSaving ? 'Enregistrement...' : editingPlan ? 'Enregistrer' : 'Créer le plan'}
                </button>
                <button onClick={() => setShowPlanForm(false)}
                  className="flex-1 h-11 bg-gray-100 text-gray-600 font-semibold rounded-xl hover:bg-gray-200 cursor-pointer transition-colors">Annuler</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ====== ADMIN / MANAGER ======
  if (role === 'ADMIN' || role === 'MANAGER') {
    return (
      <div className="p-6 animate-fadeIn">
        <Hero title={`Bonjour, ${user?.nom || '—'} 👋`} subtitle={`${user?.restaurantNom || ''} · ${role}`}>
          <button onClick={() => navigate('/commandes')} className="bg-white text-[#476C5A] px-4 py-2 rounded-xl text-sm font-bold cursor-pointer shadow-sm ring-1 ring-[#527C68]/15 hover:shadow-md hover:-translate-y-0.5 transition-all">
            📋 Commandes
          </button>
        </Hero>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Commandes du jour" value={stats?.commandesJour ?? '—'} icon="📋" tone="navy" onClick={() => navigate('/commandes')} />
          <StatCard label="Tables occupées" value={stats?.tablesOccupees ?? '—'} icon="🪑" tone="sky" onClick={() => navigate('/tables')} />
          <StatCard label="Revenus" value={stats?.revenusJour ? `${format(stats.revenusJour)} ${d}` : '—'} icon="💰" tone="green" onClick={() => navigate('/caisse')} />
          <StatCard label="En attente" value={stats?.enAttente ?? '—'} icon="⏳" tone="orange" onClick={() => navigate('/commandes')} />
        </div>
        {/* Accès rapide Admin */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div onClick={() => navigate('/abonnement')}
            className="group flex items-center gap-4 bg-white rounded-2xl p-5 border border-[#D3DED6] shadow-[0_8px_30px_-12px_rgba(41,59,49,0.18)] cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all">
            <span className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-[#5A8C84] to-[#8DBAB2] shadow-md shadow-[#5A8C84]/30 flex items-center justify-center text-2xl">⭐</span>
            <div className="flex-1">
              <p className="font-bold text-[#293B31]">Abonnement</p>
              <p className="text-xs text-gray-500 mt-0.5">Gérer l'abonnement et activer un code</p>
            </div>
            <span className="text-gray-300 group-hover:text-[#527C68] group-hover:translate-x-1 transition-all">→</span>
          </div>
          <div onClick={() => { navigate('/abonnement'); setTimeout(() => { const el = document.querySelector('#cloture-section'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 300); }}
            className="group flex items-center gap-4 bg-white rounded-2xl p-5 border border-[#D3DED6] shadow-[0_8px_30px_-12px_rgba(41,59,49,0.18)] cursor-pointer hover:-translate-y-0.5 hover:shadow-lg transition-all">
            <span className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-[#D93C44] to-[#FF7A7F] shadow-md shadow-[#E5484D]/30 flex items-center justify-center text-2xl">🔒</span>
            <div className="flex-1">
              <p className="font-bold text-[#293B31]">Clôture globale</p>
              <p className="text-xs text-gray-500 mt-0.5">Fermer tout le restaurant</p>
            </div>
            <span className="text-gray-300 group-hover:text-[#D93C44] group-hover:translate-x-1 transition-all">→</span>
          </div>
        </div>

        <div className={CARD}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-[#293B31]">🔔 Dernières commandes</h3>
            <button onClick={() => navigate('/commandes')} className="text-sm text-[#527C68] font-semibold cursor-pointer hover:underline">Voir tout →</button>
          </div>
          {latestCommands.length > 0 ? (
            <div className="space-y-2">
              {latestCommands.slice(0, 5).map((c) => (
                <div key={c.id} onClick={() => navigate('/commandes')} className="flex items-center gap-3 text-sm border-b border-[#E4ECE6] pb-3 last:border-0 cursor-pointer hover:bg-[#F1F5F0] px-2 py-1 rounded-lg">
                  <span className="text-lg">{c.typeCommande === 'A_EMPORTER' ? '🥡' : '🍽️'}</span>
                  <div className="flex-1"><p className="font-semibold text-[#293B31]">Table {c.table?.numero || '—'} · #{c.id}</p><p className="text-xs text-gray-400">{c.statut} · {format(c.montantTotal)} {d}</p></div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statutColor(c.statut)}`}>{c.statut?.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-gray-400 text-center py-6">Aucune commande récente</p>}
        </div>
      </div>
    );
  }

  // ====== SERVEUR ======
  return (
    <div className="p-6 animate-fadeIn">
      <Hero title={`Bonjour, ${user?.nom || '—'} 👋`} subtitle={`${role} · ${user?.restaurantNom || ''}`} />

      {role === 'SERVEUR' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <StatCard label="Tables assignées" value={myTables.length} icon="🪑" tone="sky" onClick={() => navigate('/tables')} />
            <StatCard label="Commandes en cours" value={latestCommands.filter((c: any) => c.statut !== 'PAYEE' && c.statut !== 'ANNULEE' && c.statut !== 'SERVIE').length} icon="📋" tone="orange" onClick={() => navigate('/commandes')} />
            <StatCard label="Servies aujourd'hui" value={latestCommands.filter((c: any) => c.statut === 'SERVIE' || c.statut === 'PAYEE').length} icon="✅" tone="green" onClick={() => navigate('/commandes')} />
          </div>

          {myTables.length > 0 && (
            <div className={`${CARD} mb-6`}>
              <h3 className="font-bold text-[#293B31] mb-4">🪑 Mes tables</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {myTables.map((t: any) => (
                  <div key={t.id} onClick={() => navigate('/tables')} className="bg-[#F7FAF7] rounded-xl p-3 text-center cursor-pointer hover:bg-[#F1F5F0] transition-colors">
                    <span className="text-2xl">🪑</span><p className="font-bold text-[#293B31]">{t.numero}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.statut === 'OCCUPEE' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{t.statut}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {(role === 'CUISINE' || role === 'BAR') && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <StatCard label="En préparation" value={latestCommands.filter((c: any) => c.statut === 'EN_PREPARATION').length} icon="🔥" tone="orange" onClick={() => navigate('/commandes')} />
            <StatCard label="Prêtes" value={latestCommands.filter((c: any) => c.statut === 'PRETE').length} icon="✅" tone="green" onClick={() => navigate('/commandes')} />
            <StatCard label="Total commandes" value={latestCommands.length} icon="📊" tone="navy" onClick={() => navigate('/commandes')} />
          </div>

          <div className={`${CARD} mb-6`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#293B31]">{role === 'CUISINE' ? '🍳' : '🍸'} Commandes à préparer</h3>
              <button onClick={() => navigate('/commandes')} className="text-sm text-[#527C68] font-semibold cursor-pointer hover:underline">Voir tout →</button>
            </div>
            {latestCommands.filter((c: any) => c.statut !== 'PAYEE' && c.statut !== 'ANNULEE' && c.statut !== 'SERVIE').length > 0 ? (
              <div className="space-y-2">
                {latestCommands.filter((c: any) => c.statut !== 'PAYEE' && c.statut !== 'ANNULEE' && c.statut !== 'SERVIE').slice(0, 8).map((c: any) => (
                  <div key={c.id} onClick={() => navigate('/commandes')} className="flex items-center justify-between py-2 border-b border-[#E4ECE6] cursor-pointer hover:bg-[#F1F5F0] px-2 rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{c.typeCommande === 'A_EMPORTER' ? '🥡' : '🍽️'}</span>
                      <div><p className="font-semibold text-sm">Table {c.table?.numero || '—'} · #{c.id}</p>
                        <p className="text-xs text-gray-400">{c.details?.length || 0} article(s) · {new Date(c.dateCommande).toLocaleTimeString('fr-FR')}</p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${statutColor(c.statut)}`}>{c.statut?.replace('_', ' ')}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-gray-400 text-center py-6">Aucune commande en attente</p>}
          </div>
        </>
      )}

      {role === 'CAISSIER' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label="Revenus du jour" value={`${format(stats?.revenusJour || 0)} ${d}`} icon="💰" tone="green" onClick={() => navigate('/caisse')} />
            <StatCard label="Commandes payées" value={stats?.commandesJour ?? '—'} icon="✅" tone="navy" onClick={() => navigate('/caisse')} />
            <StatCard label="En attente" value={stats?.enAttente ?? '—'} icon="⏳" tone="orange" onClick={() => navigate('/caisse')} />
            <StatCard label="Tables occupées" value={stats?.tablesOccupees ?? '—'} icon="🪑" tone="sky" onClick={() => navigate('/caisse')} />
          </div>
          <div className={CARD}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#293B31]">💰 Accès rapide</h3>
              <button onClick={() => navigate('/caisse')} className="bg-[#527C68] hover:bg-[#476C5A] text-white px-6 py-2.5 rounded-xl font-bold cursor-pointer shadow-sm shadow-[#527C68]/20 hover:shadow-md transition-all">Aller en caisse →</button>
            </div>
          </div>
        </>
      )}

      {/* Planning du jour (commun à SERVEUR, CUISINE, BAR, CAISSIER) */}
      {myPlanning.length > 0 && (
        <div className={`${CARD} mt-6`}>
          <h3 className="font-bold text-[#293B31] mb-3">📅 Mon planning aujourd'hui</h3>
          <div className="flex flex-wrap gap-3">
            {myPlanning.map((p: any) => (
              <div key={p.id} className="bg-[#F1F5F0] rounded-xl px-4 py-3 border border-[#D3DED6]">
                <p className="text-sm font-bold text-[#293B31]">{formatTime(p.heureDebut)} → {formatTime(p.heureFin)}</p>
                <p className="text-xs text-[#527C68]">{p.statut}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
