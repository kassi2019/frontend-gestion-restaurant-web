import { useEffect, useState } from 'react';
import { evaluationsApi } from '../services/api';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

export default function EvaluationsPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const isAllowed = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [evals, setEvals] = useState<any[]>([]);
  const [moyennes, setMoyennes] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [eRes, mRes] = await Promise.all([
        evaluationsApi.getAll(),
        evaluationsApi.getMoyennes(),
      ]);
      setEvals(eRes.data || []);
      setMoyennes(mRes.data);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const stars = (n: number) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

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
      <h1 className="text-2xl font-extrabold text-gray-800 mb-6">⭐ Avis Clients</h1>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-500 border-t-transparent" />
        </div>
      ) : (
        <>
          {/* Moyennes */}
          {moyennes && moyennes.nbAvis > 0 && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">⭐</span>
                <div>
                  <h3 className="font-bold text-gray-800">Avis clients</h3>
                  <p className="text-sm text-gray-400">{moyennes.nbAvis} avis au total</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 mb-1">Service</p>
                  <p className="text-2xl font-extrabold text-blue-600">{Number(moyennes.noteService || 0).toFixed(1)}</p>
                  <p className="text-sm text-blue-400">{stars(moyennes.noteService)}</p>
                </div>
                <div className="bg-orange-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 mb-1">Cuisine</p>
                  <p className="text-2xl font-extrabold text-orange-600">{Number(moyennes.noteCuisine || 0).toFixed(1)}</p>
                  <p className="text-sm text-orange-400">{stars(moyennes.noteCuisine)}</p>
                </div>
                <div className="bg-purple-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 mb-1">Ambiance</p>
                  <p className="text-2xl font-extrabold text-purple-600">{Number(moyennes.noteAmbiance || 0).toFixed(1)}</p>
                  <p className="text-sm text-purple-400">{stars(moyennes.noteAmbiance)}</p>
                </div>
              </div>
            </div>
          )}

          {/* Liste avis */}
          <div className="space-y-3">
            {evals.map(e => (
              <div key={e.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-semibold text-gray-800 text-sm">{e.telephone}</p>
                  <p className="text-xs text-gray-400">{new Date(e.dateCreation).toLocaleDateString('fr-FR')}</p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center mb-3">
                  <div><p className="text-xs text-gray-400">Service</p><p className="font-bold text-sm">{stars(e.noteService)}</p></div>
                  <div><p className="text-xs text-gray-400">Cuisine</p><p className="font-bold text-sm">{stars(e.noteCuisine)}</p></div>
                  <div><p className="text-xs text-gray-400">Ambiance</p><p className="font-bold text-sm">{stars(e.noteAmbiance)}</p></div>
                </div>
                {e.commentaire && (
                  <p className="text-sm text-gray-500 italic bg-gray-50 rounded-lg p-3">"{e.commentaire}"</p>
                )}
              </div>
            ))}
            {evals.length === 0 && (
              <p className="text-center text-gray-400 py-10">Aucun avis pour le moment</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
