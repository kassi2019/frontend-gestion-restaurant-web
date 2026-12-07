import { useState, useEffect, type FormEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { login, clearError } from '../store/authSlice';
import { authApi } from '../services/api';
import type { RootState, AppDispatch } from '../store';
import { useToast } from '../services/toast';

export default function LoginPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { loading, error, user, abonnementExpire } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const [tel, setTel] = useState('');
  const [pwd, setPwd] = useState('');
  const [showActivation, setShowActivation] = useState(false);
  const [actCode, setActCode] = useState('');
  const [actLoading, setActLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotTel, setForgotTel] = useState('');
  const [forgotPwd, setForgotPwd] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  // Rediriger l'ADMIN vers la page d'abonnement si l'abonnement est expiré
  useEffect(() => {
    if (user && abonnementExpire && user.role === 'ADMIN') {
      navigate('/abonnement', { replace: true });
    }
  }, [user, abonnementExpire, navigate]);

  const isExpired = error?.includes('Abonnement expiré');

  const handleLogin = (e: FormEvent) => { e.preventDefault(); if (tel && pwd) dispatch(login({ telephone: tel, mot_de_passe: pwd })); };

  const handleActivate = async () => {
    if (!actCode) return;
    setActLoading(true);
    try {
      await authApi.activerCode({ telephone: tel, code: actCode });
      setShowActivation(false); setActCode(''); dispatch(clearError());
      toast.success('Abonnement activé ! Vous pouvez vous connecter.');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Code invalide'); }
    finally { setActLoading(false); }
  };

  const handleForgot = async () => {
    if (!forgotTel || !forgotPwd) return;
    setForgotLoading(true);
    try {
      await authApi.forgotPassword({ telephone: forgotTel, newPassword: forgotPwd });
      setShowForgot(false); setForgotTel(''); setForgotPwd('');
      toast.success('Mot de passe réinitialisé. Vous pouvez vous connecter.');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Échec'); }
    finally { setForgotLoading(false); }
  };

  const inputCls = 'w-full pl-12 pr-4 h-12 bg-[#F7FAF7] border border-[#DCE5DE] rounded-xl text-[#293B31] placeholder-[#293B31]/40 focus:bg-white focus:outline-none focus:border-[#527C68] focus:ring-4 focus:ring-[#527C68]/15 transition-all';

  const features: [string, string, string][] = [
    ['📲', 'Commandes par QR code', 'Vos clients commandent directement depuis leur table.'],
    ['👨‍🍳', 'Cuisine et bar en temps réel', 'Chaque commande arrive instantanément au bon poste.'],
    ['📊', "Suivi de l'activité", "Ventes, caisse et statistiques en un coup d'œil."],
  ];

  return (
    <div className="min-h-screen flex bg-[#EEF3EF]">
      {/* ───────── Panneau gauche : visuel (tons doux tirés du logo) ───────── */}
      <aside className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative z-10 overflow-hidden text-[#293B31] shadow-[10px_0_36px_-14px_rgba(41,59,49,0.18)]">
        {/* Photo (public/login-bg.jpg, Unsplash photo-1555396273-367ea4eb4db5) + dégradé sauge en secours */}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(150deg, #F1F5F0 0%, #DDEAE1 40%, #C3D9CB 75%, #A9C8B6 100%)' }} />
        <div className="absolute inset-0 bg-cover bg-center scale-105" style={{ backgroundImage: "url('/login-bg.jpg')" }} />
        {/* Voile sauge : opaque derrière le texte (gauche), plus léger à droite pour laisser voir la photo */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(241,245,240,0.94) 0%, rgba(241,245,240,0.86) 45%, rgba(241,245,240,0.45) 80%, rgba(241,245,240,0.25) 100%)' }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(82,124,104,0.18) 0%, transparent 40%)' }} />
        {/* Cercles décoratifs */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full border border-[#527C68]/15 pointer-events-none" />
        <div className="absolute -top-8 -right-8 w-64 h-64 rounded-full border border-[#527C68]/15 pointer-events-none" />
        <div className="absolute -bottom-32 -left-20 w-[26rem] h-[26rem] rounded-full border border-[#527C68]/10 pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between w-full p-12 xl:p-16 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white shadow-lg shadow-[#293B31]/15 flex items-center justify-center overflow-hidden">
              <img src="/log1.png" alt="MenuGo" className="w-11 h-11 object-contain" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">MenuGo</span>
          </div>

          <div className="max-w-full">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 backdrop-blur-sm ring-1 ring-white text-[#293B31]/80 text-xs shadow-sm font-semibold mb-6">
              <span className="w-2 h-2 rounded-full bg-[#527C68] shadow-[0_0_8px_#527C68]" />
              Gestion de restaurant tout-en-un
            </span>
            <h1 className="font-extrabold leading-tight whitespace-nowrap text-[clamp(1.25rem,1.95vw,2.5rem)]">
              Gérez votre restaurant{' '}
              <span className="bg-gradient-to-r from-[#527C68] to-[#6F9A84] bg-clip-text text-transparent">en toute simplicité.</span>
            </h1>
            <p className="mt-4 text-lg text-[#293B31]/70">L'intelligence au service de la restauration.</p>

            <ul className="mt-10 space-y-3 max-w-lg">
              {features.map(([icon, title, desc]) => (
                <li key={title} className="flex items-center gap-4 p-3 pr-5 rounded-2xl bg-white/85 backdrop-blur-md ring-1 ring-white shadow-[0_8px_24px_-12px_rgba(41,59,49,0.2)] hover:bg-white transition-colors">
                  <span className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-xl bg-[#F1F5F0] shadow-inner">{icon}</span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="text-sm text-[#293B31]/60">{desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-[#293B31]/50">© {new Date().getFullYear()} MenuGo · Tous droits réservés</p>
        </div>
      </aside>

      {/* ───────── Panneau droit : formulaire ───────── */}
      <main className="flex-1 relative flex items-center justify-center p-6 sm:p-10 overflow-hidden bg-[#EEF3EF]">
        <div className="relative w-full max-w-md animate-slideUp">
          {/* Logo (mobile / tablette uniquement) */}
          <div className="lg:hidden text-center mb-6">
            <img src="/log1.png" alt="MenuGo" className="w-24 h-24 mx-auto object-contain rounded-3xl shadow-sm ring-1 ring-black/5 bg-white" />
          </div>

          {/* Carte du formulaire */}
          <div className="bg-white rounded-3xl ring-1 ring-black/[0.06] shadow-[0_16px_44px_-16px_rgba(41,59,49,0.22)] overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-[#527C68] to-[#8FB09E]" />
            <div className="p-8 sm:p-10">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#DCE8DF] to-[#C9DCCF] flex items-center justify-center text-[#293B31]">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-[#293B31]">Bon retour 👋</h2>
                  <p className="text-sm text-[#293B31]/60 mt-0.5">Connectez-vous à votre espace.</p>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-start gap-3 animate-fadeIn">
                  <span className="text-red-500 text-lg">⚠️</span>
                  <p className="text-red-700 text-sm flex-1">{error}</p>
                  <button onClick={() => dispatch(clearError())} className="text-red-400 hover:text-red-600 text-lg leading-none cursor-pointer" aria-label="Fermer">&times;</button>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label htmlFor="tel" className="block text-sm font-semibold text-[#293B31] mb-2">Téléphone</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M10.5 18.5h3" strokeLinecap="round" /></svg>
                    </span>
                    <input id="tel" type="tel" autoComplete="username" value={tel} onChange={e => setTel(e.target.value)}
                      placeholder="07 00 00 00 00" className={inputCls} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="pwd" className="block text-sm font-semibold text-[#293B31]">Mot de passe</label>
                    <button type="button" onClick={() => setShowForgot(true)} className="text-sm font-semibold text-[#527C68] hover:underline cursor-pointer">
                      Mot de passe oublié ?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 018 0v3" strokeLinecap="round" /></svg>
                    </span>
                    <input id="pwd" type={showPwd ? 'text' : 'password'} autoComplete="current-password" value={pwd} onChange={e => setPwd(e.target.value)}
                      placeholder="••••••••" className={inputCls + ' pr-12'} />
                    <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-gray-400 hover:text-[#527C68] hover:bg-[#F1F5F0] cursor-pointer">
                      {showPwd ? (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.4 8 2.8 10.2 2 12c1 2.5 5 7 10 7 1.6 0 3-.4 4.3-1" strokeLinecap="round" /></svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                      )}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={loading || !tel || !pwd}
                  className="group w-full h-12 mt-2 bg-[#527C68] hover:bg-[#476C5A] text-white font-bold rounded-xl shadow-sm shadow-[#527C68]/20 hover:shadow-md hover:shadow-[#527C68]/25 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-70 disabled:shadow-none disabled:translate-y-0 disabled:cursor-not-allowed cursor-pointer">
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Connexion...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      Se connecter
                      <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                  )}
                </button>
              </form>

              {isExpired && (
                <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 animate-fadeIn">
                  <p className="text-sm text-amber-800">Votre abonnement a expiré.</p>
                  <button onClick={() => setShowActivation(true)} className="text-sm font-bold bg-[#527C68] text-white px-4 py-2 rounded-lg hover:bg-[#476C5A] transition-colors cursor-pointer">
                    Activer
                  </button>
                </div>
              )}
            </div>

            <div className="px-8 sm:px-10 py-4 bg-[#F7FAF7] border-t border-[#E6ECE7] flex items-center justify-center gap-2 text-xs text-[#293B31]/60">
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" strokeLinejoin="round" /><path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Connexion sécurisée
            </div>
          </div>
        </div>
      </main>

      {/* Activation Modal */}
      {showActivation && (
        <div className="modal-overlay fixed inset-0 flex items-center justify-center z-50 p-4" onClick={() => setShowActivation(false)}>
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-slideUp" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#293B31] mb-2">🔑 Activation</h3>
            <p className="text-sm text-[#293B31]/60 mb-4">Votre abonnement a expiré. Entrez un code d'activation.</p>
            <input
              type="text" value={actCode} onChange={e => setActCode(e.target.value.toUpperCase())}
              placeholder="RESTO-XXXX-XXXX-XXXX"
              className="w-full h-12 bg-[#F7FAF7] border border-[#DCE5DE] rounded-xl px-4 text-[#293B31] placeholder-gray-400 focus:outline-none focus:border-[#527C68] mb-4 font-mono text-sm"
            />
            <button onClick={handleActivate} disabled={actLoading}
              className="w-full h-11 bg-[#527C68] text-white font-bold rounded-xl hover:bg-[#476C5A] disabled:opacity-60 cursor-pointer transition-colors">
              {actLoading ? 'Activation...' : 'Activer l\'abonnement'}
            </button>
            <button onClick={() => { setShowActivation(false); setActCode(''); }} className="w-full mt-3 text-sm text-[#293B31]/50 hover:text-[#293B31] cursor-pointer py-2">Annuler</button>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgot && (
        <div className="modal-overlay fixed inset-0 flex items-center justify-center z-50 p-4" onClick={() => setShowForgot(false)}>
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-slideUp" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#293B31] mb-2">Réinitialiser</h3>
            <p className="text-sm text-[#293B31]/60 mb-4">Entrez votre numéro et un nouveau mot de passe.</p>
            <input type="tel" value={forgotTel} onChange={e => setForgotTel(e.target.value)} placeholder="Téléphone" className="w-full h-11 bg-[#F7FAF7] border border-[#DCE5DE] rounded-xl px-4 text-[#293B31] mb-3 focus:outline-none focus:border-[#527C68]" />
            <input type="text" value={forgotPwd} onChange={e => setForgotPwd(e.target.value)} placeholder="Nouveau mot de passe" className="w-full h-11 bg-[#F7FAF7] border border-[#DCE5DE] rounded-xl px-4 text-[#293B31] mb-4 focus:outline-none focus:border-[#527C68]" />
            <button onClick={handleForgot} disabled={forgotLoading} className="w-full h-11 bg-[#527C68] text-white font-bold rounded-xl hover:bg-[#476C5A] disabled:opacity-60 cursor-pointer transition-colors">
              {forgotLoading ? 'Réinitialisation...' : 'Réinitialiser'}
            </button>
            <button onClick={() => { setShowForgot(false); setForgotTel(''); setForgotPwd(''); }} className="w-full mt-3 text-sm text-[#293B31]/50 hover:text-[#293B31] cursor-pointer py-2">Annuler</button>
          </div>
        </div>
      )}
    </div>
  );
}
