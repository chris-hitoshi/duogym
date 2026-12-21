// Web keeps data in localStorage; expo-sqlite on web would need WASM bundling and COOP/COEP headers.
const ls = () => (typeof window === 'undefined' ? null : window.localStorage); // undefined during static rendering
export const Storage = {
  getItemSync: (key: string) => ls()?.getItem(key) ?? null,
  setItemSync: (key: string, value: string) => ls()?.setItem(key, value),
};
