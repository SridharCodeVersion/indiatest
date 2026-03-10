import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "bk_auth_token";
let _token: string | null = null;

export async function loadToken(): Promise<string | null> {
  try {
    _token = await AsyncStorage.getItem(TOKEN_KEY);
    return _token;
  } catch {
    return null;
  }
}

export async function saveToken(token: string): Promise<void> {
  _token = token;
  try {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export async function clearToken(): Promise<void> {
  _token = null;
  try {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export function getToken(): string | null {
  return _token;
}
