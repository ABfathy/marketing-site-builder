export const MIKO_TUCKED_STORAGE_KEY = "marketing-site-builder:miko-tucked";

type StorageReader = Pick<Storage, "getItem">;
type StorageWriter = Pick<Storage, "setItem">;

export function readMikoTuckedPreference(storage: StorageReader): boolean {
  try {
    return storage.getItem(MIKO_TUCKED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function writeMikoTuckedPreference(storage: StorageWriter, tucked: boolean): boolean {
  try {
    storage.setItem(MIKO_TUCKED_STORAGE_KEY, String(tucked));
    return true;
  } catch {
    return false;
  }
}
