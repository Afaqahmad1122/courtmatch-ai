import appReducer from './appSlice';
import userReducer from './userSlice';
import clubReducer from './clubSlice';
import generalReducer from './generalSlice';
import {combineReducers} from '@reduxjs/toolkit';

const rootReducer = combineReducers({
  appReducer,
  userReducer,
  clubReducer,
  generalReducer,
});

export type RootState = ReturnType<typeof rootReducer>;
export default rootReducer;
