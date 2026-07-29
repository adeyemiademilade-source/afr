import { useEffect } from "react";
import { router } from "@inertiajs/react";
import { route } from "ziggy-js";

export function useAdvisorHeartbeat() {
  useEffect(() => {
    const ping = () => {
      fetch(route("admin.advisor.heartbeat"), {
        method: "POST",
        headers: {
          "X-CSRF-TOKEN": (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content,
          "Content-Type": "application/json",
        },
      });
    };
    ping();
    const interval = setInterval(ping, 30000);
    return () => clearInterval(interval);
  }, []);
}