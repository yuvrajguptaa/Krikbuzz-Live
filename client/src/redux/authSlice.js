import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authApi } from '../services/api';

const storedToken = localStorage.getItem('krikbuzz_token');
const storedUser = (() => {
  try {
    const raw = localStorage.getItem('krikbuzz_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
})();

export const signupThunk = createAsyncThunk('auth/signup', async (payload, { rejectWithValue }) => {
  try {
    return await authApi.signup(payload);
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const loginThunk = createAsyncThunk('auth/login', async (payload, { rejectWithValue }) => {
  try {
    return await authApi.login(payload);
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const restoreSessionThunk = createAsyncThunk(
  'auth/restore',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('krikbuzz_token');
      if (!token) return null;
      const data = await authApi.me();
      return data.user;
    } catch (err) {
      localStorage.removeItem('krikbuzz_token');
      localStorage.removeItem('krikbuzz_user');
      return rejectWithValue(err.message);
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    token: storedToken || null,
    user: storedUser,
    loading: false,
    error: null,
  },
  reducers: {
    logout(state) {
      state.token = null;
      state.user = null;
      state.error = null;
      localStorage.removeItem('krikbuzz_token');
      localStorage.removeItem('krikbuzz_user');
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(signupThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signupThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.user = action.payload.user;
        localStorage.setItem('krikbuzz_token', action.payload.token);
        localStorage.setItem('krikbuzz_user', JSON.stringify(action.payload.user));
      })
      .addCase(signupThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Signup failed';
      })
      .addCase(loginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.user = action.payload.user;
        localStorage.setItem('krikbuzz_token', action.payload.token);
        localStorage.setItem('krikbuzz_user', JSON.stringify(action.payload.user));
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Login failed';
      })
      .addCase(restoreSessionThunk.fulfilled, (state, action) => {
        if (action.payload) {
          state.user = action.payload;
          localStorage.setItem('krikbuzz_user', JSON.stringify(action.payload));
        }
      })
      .addCase(restoreSessionThunk.rejected, (state) => {
        state.token = null;
        state.user = null;
      });
  },
});

export const { logout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
