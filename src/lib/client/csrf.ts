import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/constants";

function readCookie(name: string) {
  if (typeof document === "undefined") {
    return "";
  }

  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.split("=")[1] ?? "";
}

export function adminFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = decodeURIComponent(readCookie(CSRF_COOKIE_NAME));

  if (token) {
    headers.set(CSRF_HEADER_NAME, token);
  }

  return fetch(input, {
    ...init,
    headers,
  });
}
