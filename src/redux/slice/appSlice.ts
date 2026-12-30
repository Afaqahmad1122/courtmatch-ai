import { createSlice, PayloadAction } from '@reduxjs/toolkit';


interface AppState {
    language: string;
    isDevMode: boolean;
    isDarkMode: boolean;
}

const initialState: AppState = {
    language: 'en',
    isDevMode: false,
    isDarkMode: false,
}

const appSlice = createSlice({
    name: 'appReducer',
    initialState,

    reducers: {
        SET_DEV_MODE: (state, action: PayloadAction<boolean>) => {
            state.isDevMode = action.payload;
        },
        SET_DARK_MODE: (state, action: PayloadAction<boolean>) => {
            state.isDarkMode = action.payload;
        },
        SET_LANGUAGE: (state, { payload }: PayloadAction<string>) => {
            state.language = payload;
        },
    }
})

export const {
    SET_LANGUAGE,
    SET_DEV_MODE,
    SET_DARK_MODE,
} = appSlice.actions;

export default appSlice.reducer;