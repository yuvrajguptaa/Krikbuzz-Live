import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import matchReducer from './matchSlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    match: matchReducer,
    ui: uiReducer,
  },
});
