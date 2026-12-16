import Constants from 'expo-constants';

export interface AppEnv {
  authDisabled: boolean;
  apiBaseUrl: string;
  springApiBaseUrl: string;
  cookieSecure: boolean;
  directusBaseUrl: string;
  directusStaticToken: string;
  directusInvoicePdfFolderId: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Partial<AppEnv>;

export const env: AppEnv = {
  authDisabled: extra.authDisabled ?? false,
  apiBaseUrl: extra.apiBaseUrl ?? 'http://vtc:8093',
  springApiBaseUrl: extra.springApiBaseUrl ?? 'http://vtc:8089',
  cookieSecure: extra.cookieSecure ?? false,
  directusBaseUrl: extra.directusBaseUrl ?? extra.apiBaseUrl ?? 'http://vtc:8093',
  directusStaticToken: extra.directusStaticToken ?? '',
  directusInvoicePdfFolderId: extra.directusInvoicePdfFolderId ?? '',
};
