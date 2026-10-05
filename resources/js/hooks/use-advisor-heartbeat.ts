import { useEffect } from "react";
import { route } from "ziggy-js";

// Keeps advisors.last_seen_at fresh so the public website chat shows "online"
// (GuestChatController counts an advisor online for 45s after their last
// ping). It's mounted once in AdminLayout for the advisor role — so it runs on
// every admin page, not just the guest-chat ones — and the guest-chat pages
// still call it too (admin has no advisor profile unless one was created).
//
// All callers share ONE timer: it starts with the first subscriber and stops
// with the last, so mounting it in the layout AND a page never double-pings.
const INTERVAL_MS = 30000;

let subscribers = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function ping() {
  const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content ?? "";

  fetch(route("admin.advisor.heartbeat"), {
    method: "POST",
    headers: {
      "X-CSRF-TOKEN": csrf,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  }).catch(() => {
    // Offline or mid-navigation — the next tick tries again.
  });
}

export function useAdvisorHeartbeat(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    if (subscribers++ === 0) {
      ping();
      timer = setInterval(ping, INTERVAL_MS);
    }

    return () => {
      if (--subscribers === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, [enabled]);
}
