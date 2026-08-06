"use server";

import { cookies } from "next/headers";
import { isLocale } from "./index";

/** Persist the chosen UI locale in a cookie (read by getLocale/getT). */
export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set("locale", locale, {
    path: "/",
    maxAge: 31_536_000,
    sameSite: "lax",
  });
}
