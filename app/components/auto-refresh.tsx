"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Debe coincidir con el `revalidate` de las páginas: refrescar más seguido no trae datos nuevos
// y solo suma requests al CDN.
const REFRESH_INTERVAL_MS = 300_000;

export function AutoRefresh() {
  const router = useRouter();
  const [updated, setUpdated] = useState(false);
  const lastRefresh = useRef(0);

  useEffect(() => {
    const refresh = () => {
      lastRefresh.current = performance.now();
      router.refresh();
      setUpdated(true);
      setTimeout(() => setUpdated(false), 3000);
    };

    // No refrescar pestañas en segundo plano
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, REFRESH_INTERVAL_MS);

    // Al volver a la pestaña, refrescar solo si los datos quedaron viejos
    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        performance.now() - lastRefresh.current >= REFRESH_INTERVAL_MS
      ) {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [router]);

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {updated && "Cotizaciones actualizadas"}
    </div>
  );
}
