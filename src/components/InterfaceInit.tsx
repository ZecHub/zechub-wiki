"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { applyInterface } from "@/lib/interfaces";
import {
  readInterfaceCookieValue,
  resolveInterfacePreference,
  saveInterfacePreference,
} from "@/lib/interfacePreference";

export default function InterfaceInit({
  initialInterface,
}: {
  initialInterface: string;
}) {
  const router = useRouter();

  useEffect(() => {
    const cookie = readInterfaceCookieValue(document.cookie);
    if (cookie) {
      applyInterface(cookie);
      return;
    }
    const resolved = resolveInterfacePreference(
      document.cookie,
      window.localStorage,
    );
    applyInterface(resolved);
    if (resolved !== initialInterface) {
      saveInterfacePreference(resolved);
      router.refresh();
    }
  }, [initialInterface, router]);

  return null;
}
