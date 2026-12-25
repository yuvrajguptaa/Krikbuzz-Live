import { createSlice } from '@reduxjs/toolkit';

const savedTheme = localStorage.getItem('krikbuzz_theme') || 'dark';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: savedTheme,
    toasts: [],
  },
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('krikbuzz_theme', state.theme);
    },
    addToast(state, action) {
      const { message, type = 'info', id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` } = action.payload;
      state.toasts.push({ id, message, type });
    },
    removeToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { toggleTheme, addToast, removeToast } = uiSlice.actions;
export default uiSlice.reducer;
