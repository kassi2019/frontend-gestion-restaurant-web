import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store';
import { logout } from '../store/authSlice';
import { API_URL } from '../config';
import { connectSocket, disconnectSocket, onNotification } from '../services/socket';
import OfflineBanner from './OfflineBanner';
import { useToast } from '../services/toast';

const allMenuItems = [
  { path: '/', label: 'Accueil', icon: '🏠', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE', 'SERVEUR', 'CUISINE', 'BAR', 'CAISSIER'] },
  { path: '/tables', label: 'Tables', icon: '🪑', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE', 'SERVEUR'] },
  { path: '/assign-tables', label: 'Affectation', icon: '🔄', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
  { path: '/commandes', label: 'Commandes', icon: '📋', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE', 'SERVEUR', 'CUISINE', 'BAR'] },
  { path: '/reception', label: 'Réception', icon: '📋', roles: ['RECEPTIONNISTE'] },
  { path: '/reservations', label: 'Réservations', icon: '🪑', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE'] },
  { path: '/livraisons', label: 'Livraisons', icon: '🚚', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE'] },
  { path: '/menu', label: 'Menu', icon: '🍽️', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE'] },
  { path: '/planning', label: 'Planning', icon: '📅', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE', 'SERVEUR', 'CUISINE', 'BAR', 'CAISSIER'] },
  { path: '/caisse', label: 'Caisse', icon: '💰', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CAISSIER'] },
  { path: '/users', label: 'Users', icon: '👥', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
  { path: '/notifications', label: 'Notifs', icon: '🔔', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'RECEPTIONNISTE', 'SERVEUR', 'CUISINE', 'BAR', 'CAISSIER'] },
  { path: '/stats', label: 'Stats', icon: '📊', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
  { path: '/parametres', label: 'Paramètres', icon: '⚙️', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CAISSIER', 'RECEPTIONNISTE'] },
  { path: '/stock', label: 'Stock', icon: '📦', roles: ['ADMIN', 'MANAGER'] },
  { path: '/evaluations', label: 'Avis', icon: '⭐', roles: ['ADMIN', 'MANAGER'] },
  { path: '/abonnement', label: 'Abonnement', icon: '⭐', roles: ['SUPER_ADMIN', 'ADMIN'] },
  { path: '/super/codes', label: 'Générer codes', icon: '🔑', roles: ['SUPER_ADMIN'] },
];

export default function Layout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const user = useSelector((s: RootState) => s.auth.user);
  const abonnementExpire = useSelector((s: RootState) => s.auth.abonnementExpire);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifBadge, setNotifBadge] = useState(0);

  const isAdminExpired = abonnementExpire && user?.role === 'ADMIN';

  // Rediriger l'ADMIN vers la page d'abonnement si l'abonnement est expiré
  useEffect(() => {
    if (isAdminExpired && location.pathname !== '/abonnement') {
      navigate('/abonnement', { replace: true });
    }
  }, [isAdminExpired, location.pathname, navigate]);

  const handleLogout = () => { disconnectSocket(); dispatch(logout()); navigate('/'); };

  useEffect(() => {
    if (user?.id && user?.role) {
      connectSocket(user.id, user.role);
      const unsub = onNotification((data: any) => {
        setNotifBadge(n => n + 1);
        if (data?.message) toast.info(data.message);
      });
      return () => { unsub(); disconnectSocket(); };
    }
  }, [user?.id, user?.role]);

  const photoUrl = user?.photo
    ? (user.photo.startsWith('http') ? user.photo : `${API_URL}${user.photo}`)
    : null;

  return (
    <div className="flex h-screen overflow-hidden bg-[#EEF3EF]">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white border-r border-[var(--border)] shadow-[2px_0_16px_-10px_rgba(41,59,49,0.15)] z-10 flex flex-col transition-all duration-300 shrink-0`}>
        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-4 border-b border-[var(--border)]">
          {user?.restaurantLogo ? (
            <img src={user.restaurantLogo.startsWith('http') ? user.restaurantLogo : `${API_URL}${user.restaurantLogo}`} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
          ) : (
            <img src="/log1.png" alt="menuGo" className="w-9 h-9 object-contain shrink-0" />
          )}
          {sidebarOpen && <span className="font-extrabold text-[#293B31] text-lg truncate">{user?.restaurantNom || 'menuGo'}</span>}
        </div>

        {/* User */}
        <div className="p-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            {photoUrl ? (
              <img src={photoUrl} alt="" className="w-10 h-10 rounded-full object-cover border-2 border-[#C9DCCF]" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7FA691] to-[#527C68] flex items-center justify-center text-white font-bold text-sm shadow-md">
                {user?.nom?.charAt(0)?.toUpperCase() || '?'}
              </div>
            )}
            {sidebarOpen && (
              <div className="overflow-hidden">
                <p className="font-bold text-[#293B31] text-sm truncate">{user?.nom || '—'}</p>
                <p className="text-xs font-semibold text-[#293B31]/70 truncate">{user?.role}</p>
              </div>
            )}
          </div>
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {(user?.modules?.length ? user.modules.map((m: any) => ({ path: m.route, label: m.nom, icon: m.icon })) : allMenuItems)
            .filter((m: any) => {
              // Vérifier que le rôle a accès à ce menu
              const roleAllowed = allMenuItems.find(a => a.path === m.path)?.roles.includes(user?.role || '') ?? true;
              if (!roleAllowed) return false;
              // Si abonnement expiré et ADMIN, afficher uniquement Abonnement et Notifications
              if (isAdminExpired) {
                return m.path === '/abonnement' || m.path === '/notifications';
              }
              return true;
            })
            .map((m: any) => (
            <NavLink key={m.path} to={m.path} end={m.path === '/'}
              onClick={() => { if (m.path === '/notifications') setNotifBadge(0); }}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 ${isActive ? 'bg-[#DFEAE3] text-[#3B5A4B] font-semibold shadow-sm shadow-[#527C68]/10' : 'text-[#293B31] hover:bg-[#F1F5F0] hover:text-[#527C68]'}`
              }>
              <span className="text-lg shrink-0 relative">
                {m.icon}
                {m.path === '/notifications' && notifBadge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">{notifBadge > 9 ? '9+' : notifBadge}</span>
                )}
              </span>
              {sidebarOpen && <span className="text-[15px] font-semibold">{m.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-[var(--border)] space-y-1">
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-600 hover:bg-red-50 transition-all cursor-pointer">
            <span className="text-lg">🚪</span>
            {sidebarOpen && <span className="text-[15px] font-bold">Quitter</span>}
          </button>
        </div>
      </aside>

      {/* Collapse toggle */}
      <button onClick={() => setSidebarOpen(!sidebarOpen)}
        className="absolute left-0 bottom-6 z-20 bg-white border border-[var(--border)] rounded-r-xl px-2 py-3 shadow-sm cursor-pointer hover:bg-[#F1F5F0] transition-all"
        style={{ left: sidebarOpen ? '15rem' : '4.5rem' }}>
        <span className="text-xs">{sidebarOpen ? '◀' : '▶'}</span>
      </button>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto flex flex-col">
        <OfflineBanner />
        <div className="flex-1">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
