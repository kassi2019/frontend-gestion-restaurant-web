import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authApi } from '../services/api';

export interface ModuleInfo { id: number; nom: string; icon: string; route: string; }

export interface User {
  id: number; nom: string; telephone: string; role: string;
  photo?: string; restaurantId: number; devise?: string;
  restaurantNom?: string; restaurantLogo?: string; restaurantTelephone?: string;
  typeAbonnement?: string; dateFinAbonnement?: string | null;
  modeGestion?: string;
  modules?: ModuleInfo[];
  abonnementExpire?: boolean;
}

interface AuthState {
  user: User | null; token: string | null;
  loading: boolean; error: string | null;
  abonnementExpire: boolean;
}

// Le localStorage est partagé par toutes les applis servies sur la même origine
// (ex. localhost:5173). On ne garde la session que si elle a bien le format de RestoPro,
// sinon une donnée d'une autre appli (ex. role = objet) fait planter l'affichage.
const loadStoredSession = (): { user: User | null; token: string | null; abonnementExpire: boolean } => {
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    const token = localStorage.getItem('token');
    const valid = token && user && typeof user === 'object'
      && typeof user.id === 'number' && typeof user.nom === 'string' && typeof user.role === 'string';
    if (valid) {
      return { user, token, abonnementExpire: JSON.parse(localStorage.getItem('abonnementExpire') || 'false') === true };
    }
  } catch { /* JSON invalide : on repart d'une session vide */ }
  localStorage.removeItem('token'); localStorage.removeItem('user'); localStorage.removeItem('abonnementExpire');
  return { user: null, token: null, abonnementExpire: false };
};

const initialState: AuthState = {
  ...loadStoredSession(),
  loading: false, error: null,
};

export const login = createAsyncThunk(
  'auth/login',
  async (credentials: { telephone: string; mot_de_passe: string }, { rejectWithValue }) => {
    try {
      const { data } = await authApi.login(credentials);
      localStorage.setItem('token', data.token);
      // Ajouter le flag abonnementExpire à l'utilisateur stocké
      const userWithFlag = { ...data.utilisateur, abonnementExpire: data.abonnementExpire || false };
      localStorage.setItem('user', JSON.stringify(userWithFlag));
      localStorage.setItem('abonnementExpire', JSON.stringify(data.abonnementExpire || false));
      return { ...data, utilisateur: userWithFlag };
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Erreur de connexion';
      return rejectWithValue(msg);
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null; state.token = null; state.abonnementExpire = false;
      localStorage.removeItem('token'); localStorage.removeItem('user');
      localStorage.removeItem('abonnementExpire');
    },
    updateUser: (state, action) => {
      state.user = { ...state.user!, ...action.payload };
      localStorage.setItem('user', JSON.stringify(state.user));
    },
    clearError: (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(login.fulfilled, (s, a) => {
        s.loading = false; s.token = a.payload.token; s.user = a.payload.utilisateur;
        s.abonnementExpire = a.payload.abonnementExpire || false;
      })
      .addCase(login.rejected, (s, a) => { s.loading = false; s.error = a.payload as string; });
  },
});

export const { logout, updateUser, clearError } = authSlice.actions;
export default authSlice.reducer;
