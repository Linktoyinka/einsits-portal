import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error';
}

export interface UiState {
  paletteOpen: boolean;
  navOpen: boolean;
  toasts: Toast[];
  nextToastId: number;
}

const initialState: UiState = { paletteOpen: false, navOpen: false, toasts: [], nextToastId: 1 };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    openPalette(state) {
      state.paletteOpen = true;
      state.navOpen = false;
    },
    closePalette(state) {
      state.paletteOpen = false;
    },
    togglePalette(state) {
      state.paletteOpen = !state.paletteOpen;
    },
    setNavOpen(state, action: PayloadAction<boolean>) {
      state.navOpen = action.payload;
    },
    showToast: {
      reducer(state, action: PayloadAction<Omit<Toast, 'id'>>) {
        state.toasts.push({ id: state.nextToastId++, ...action.payload });
        if (state.toasts.length > 3) state.toasts.shift();
      },
      prepare(text: string, tone: Toast['tone'] = 'info') {
        return { payload: { text, tone } };
      },
    },
    dismissToast(state, action: PayloadAction<number>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { openPalette, closePalette, togglePalette, setNavOpen, showToast, dismissToast } = uiSlice.actions;
export default uiSlice.reducer;
