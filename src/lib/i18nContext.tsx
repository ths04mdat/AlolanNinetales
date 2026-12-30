import { createContext, useContext } from 'react';
import en from '../i18n/en.json';

export type I18nDict = typeof en;

export const I18nContext = createContext<I18nDict>(en);

export function useI18n(): I18nDict {
  return useContext(I18nContext);
}
