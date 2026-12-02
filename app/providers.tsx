"use client";
import { Toaster } from "sonner";
import { installAuth } from "@/lib/authFetch";
import { installImageFallback } from "@/lib/imageFallback";

// Before any page code runs: the token on every API call, and expired
// sessions back to sign-in.
installAuth();
installImageFallback();

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Toaster position="top-center" richColors closeButton />
      {children}
    </>
  );
}
