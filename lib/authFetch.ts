"use client";

// Every request to our API carries the login token, and an expired session
// sends the person back to sign in, wherever the request came from (many
// pages call fetch/axios directly). Installed once, before any page code
// runs (see app/providers.tsx).
import axios from "axios";
import { API_ORIGIN, UPLOAD_ORIGIN } from "@/lib/api";

const ours = (url: string) =>
  url.startsWith("/nest-api") ||
  url.startsWith(`${window.location.origin}/nest-api`) ||
  url.startsWith(API_ORIGIN) ||
  url.startsWith(UPLOAD_ORIGIN);

const isAuthCall = (url: string) => /\/auth\/(login|signup|google)\b/.test(url);

let redirecting = false;
function sessionExpired() {
  if (redirecting || window.location.pathname.startsWith("/login")) return;
  redirecting = true;
  try {
    localStorage.removeItem("token");
  } catch {
    /* storage blocked */
  }
  const back = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.assign(`/login?expired=1&next=${back}`);
}

let installed = false;
export function installAuth() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const token = () => {
    try {
      return localStorage.getItem("token");
    } catch {
      return null;
    }
  };

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!ours(url)) return nativeFetch(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const t = token();
    if (t && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${t}`);
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 401 && !isAuthCall(url) && t) sessionExpired();
    return res;
  };

  axios.interceptors.request.use((config) => {
    const url = `${config.baseURL ?? ""}${config.url ?? ""}`;
    const t = token();
    if (t && ours(url) && !config.headers?.Authorization) config.headers.set?.("Authorization", `Bearer ${t}`);
    return config;
  });
  axios.interceptors.response.use(undefined, (err) => {
    const url = `${err?.config?.baseURL ?? ""}${err?.config?.url ?? ""}`;
    if (err?.response?.status === 401 && ours(url) && !isAuthCall(url) && token()) sessionExpired();
    return Promise.reject(err);
  });
}
