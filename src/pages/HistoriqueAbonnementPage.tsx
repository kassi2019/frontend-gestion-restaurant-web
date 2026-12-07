import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../store';

export default function HistoriqueAbonnementPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const restaurantNom = searchParams.get('nom') || 'Restaurant';
  const user = useSelector((s: RootState) => s.auth.user);
  const navigate = useNavigate();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role !== 'SUPER_ADMIN') { navigate('/'); return; }
    if (!id) return;
    authApi.getHistorique(parseInt(id))
      .then(({ data }) => setData(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, user, navigate]);

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('fr-FR'); } catch { return d; }
  };
  const formatDateTime = (d: string) => {
    try { return new Date(d).toLocaleString('fr-FR'); } catch { return d; }
  };

  const typeIcon = (t: string) => {
    switch (t) {
      case 'TRIAL': return '🆓';
      case 'MENSUEL': return '📅';
      case 'TRIMESTRIEL': return '⭐';
      case 'ANNUEL': return '👑';
      default: return '📌';
    }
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
      <button onClick={() => navigate('/super/codes')} className="text-sm text-orange-500 font-semibold cursor-pointer hover:underline mb-4 inline-block">
        ← Retour
      </button>
      <h1 className="text-2xl font-extrabold text-gray-800 mb-2">📜 Historique Abonnement</h1>
      <p className="text-gray-400 text-sm mb-6">{restaurantNom}</p>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-500 border-t-transparent" />
        </div>
      ) : data ? (
        <>
          {/* Abonnement actuel */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
            <h3 className="font-bold text-gray-800 mb-3">Abonnement actuel</h3>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{typeIcon(data.restaurant?.typeAbonnement)}</span>
              <div>
                <p className="font-semibold text-gray-700">{data.restaurant?.typeAbonnement || '—'}</p>
                {data.restaurant?.dateFinAbonnement && (
                  <p className="text-sm text-gray-400">Expire le {formatDateTime(data.restaurant.dateFinAbonnement)}</p>
                )}
              </div>
            </div>
          </div>

          {/* Historique */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-800 mb-4">📋 Historique ({data.historique?.length || 0})</h3>
            {data.historique?.length > 0 ? (
              <div className="space-y-4">
                {data.historique.map((h: any, idx: number) => (
                  <div key={h.id} className="flex gap-4">
                    {/* Timeline dot & line */}
                    <div className="flex flex-col items-center">
                      <div className="w-3 h-3 rounded-full bg-orange-400 shrink-0" />
                      {idx < data.historique.length - 1 && <div className="w-0.5 flex-1 bg-gray-200 mt-1" />}
                    </div>
                    {/* Content */}
                    <div className="flex-1 pb-4">
                      <p className="text-sm font-semibold text-gray-800">
                        {typeIcon(h.typeAbonnement)} {h.typeAbonnement} — {h.dureeJours} jours
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Du {formatDate(h.dateDebut)} au {formatDate(h.dateFin)}
                      </p>
                      {h.codeUtilise && (
                        <p className="text-xs font-mono text-gray-500 mt-1 bg-gray-50 rounded px-2 py-0.5 inline-block">
                          Code : {h.codeUtilise}
                        </p>
                      )}
                      <p className="text-xs text-gray-300 mt-1">{formatDate(h.dateCreation)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-6">Aucun historique</p>
            )}
          </div>
        </>
      ) : (
        <p className="text-center text-gray-400 py-10">Aucune donnée</p>
      )}
    </div>
  );
}
