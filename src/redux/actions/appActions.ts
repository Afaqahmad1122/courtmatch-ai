import { appDispatch } from "../store";
import {
    SET_DEV_MODE,
    SET_LANGUAGE,
    SET_DARK_MODE,
} from "../slice/appSlice";



export const setIsDarkMode = (isDarkMode: boolean) => {
    appDispatch(SET_DARK_MODE(isDarkMode));
}

export const setIsDevMode = (isDevMode: boolean) => {
    appDispatch(SET_DEV_MODE(isDevMode));
}

export const setLanguage = (language: string) => {
    appDispatch(SET_LANGUAGE(language));
}
