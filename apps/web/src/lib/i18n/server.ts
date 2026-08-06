import { cookies } from "next/headers";
import { getDictionary, isLocale, type Locale } from "./index";

const COOKIE = "locale";

/** Current locale from the cookie (defaults to English). */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(COOKIE)?.value;
  return isLocale(value) ? value : "en";
}

/** Locale-resolved dictionary for the current request. */
export async function getT() {
  return getDictionary(await getLocale());
}
