import React, { useState, useEffect, useCallback } from "react";
import { ArrowUp } from "lucide-react";


const RING_R = 21;               // SVG circle radius
const RING_CIRC = 2 * Math.PI * RING_R;  // circumference ≈ 131.95

export default function ScrollMeter({ containerRef = null }) {
  const [pct, setPct] = useState(0);
  const [visible, setVisible] = useState(false);

  const computeScroll = useCallback(() => {
    const el = containerRef?.current;
    let scrollTop, scrollHeight, clientHeight;

    if (el) {
      scrollTop    = el.scrollTop;
      scrollHeight = el.scrollHeight;
      clientHeight = el.clientHeight;
    } else {
      scrollTop    = window.scrollY || document.documentElement.scrollTop;
      scrollHeight = document.documentElement.scrollHeight;
      clientHeight = window.innerHeight;
    }

    const max   = scrollHeight - clientHeight;
    const ratio = max > 0 ? Math.min(scrollTop / max, 1) : 0;
    const p     = Math.round(ratio * 100);

    setPct(p);
    setVisible(ratio > 0.12);
  }, [containerRef]);

  useEffect(() => {
    const target = containerRef?.current ?? window;
    target.addEventListener("scroll", computeScroll, { passive: true });
    computeScroll();
    return () => target.removeEventListener("scroll", computeScroll);
  }, [computeScroll, containerRef]);

  function scrollToTop() {
    const target = containerRef?.current;
    if (target) {
      target.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Stroke offset: 0 = full ring visible, CIRC = empty
  const dashOffset = RING_CIRC - (RING_CIRC * pct) / 100;

  return (
    <>
      {/* ── Top progress bar ── */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Page reading progress"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          zIndex: 9999,
          height: "3px",
          width: `${pct}%`,
          background: "#34325d",
          borderRadius: "0 2px 2px 0",
          transition: "width 80ms linear",
          pointerEvents: "none",
        }}
      />

      {/* ── Back to top button ──
          Pinned to the left (GuestChatWidget owns bottom-right, see
          guest-chat-widget.tsx's `fixed bottom-5 right-5`) so the two
          floating widgets never stack on top of each other.
          Vertically centred on the chat launcher (bottom-5 + half its
          h-14 = 48px from the bottom edge): the ring is 48px tall, so
          `bottom: 24px` puts both centres on the same horizontal line.
          The % label is absolutely positioned under the ring so it
          doesn't shift that centre.
          z-index 65: below the mobile nav (z-[70] in header-3.jsx) so an
          open menu is never covered by this button. */}
      <div
        aria-hidden={!visible}
        style={{
          position: "fixed",
          bottom: "24px",
          left: "2rem",
          zIndex: 65,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "6px",
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(12px)",
          transition: "opacity 0.25s ease, transform 0.25s ease",
          pointerEvents: visible ? "all" : "none",
        }}
      >
        {/* Ring + button */}
        <div style={{ position: "relative", width: 48, height: 48 }}>
          {/* SVG ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            width="48"
            height="48"
            style={{
              position: "absolute",
              inset: 0,
              transform: "rotate(-90deg)",
              overflow: "visible",
            }}
          >
            {/* Track */}
            <circle
              cx="24" cy="24" r={RING_R}
              fill="none"
              stroke="rgba(10,31,28,0.12)"
              strokeWidth="2.5"
            />
            {/* Fill */}
            <circle
              cx="24" cy="24" r={RING_R}
              fill="none"
              stroke="#34325d"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRC}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 100ms linear" }}
            />
          </svg>

          {/* Inner button */}
          <button
            onClick={scrollToTop}
            aria-label={`Back to top — ${pct}% read`}
            style={{
              position: "absolute",
              inset: "4px",
              borderRadius: "50%",
              background: "#ffffff",
              border: "1px solid rgba(10,31,28,0.10)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(10,31,28,0.10)",
              transition: "background 0.15s, transform 0.15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#F7F5F0";
              e.currentTarget.querySelector("svg").style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.querySelector("svg").style.transform = "translateY(0)";
            }}
            onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
            onMouseUp={(e)   => (e.currentTarget.style.transform = "scale(1)")}
          >
            <ArrowUp
              size={18}
              color="#34325d"
              strokeWidth={2.5}
              style={{ transition: "transform 0.15s" }}
            />
          </button>
        </div>

        {/* Percentage label */}
        <span
          style={{
            position: "absolute",
            top: "100%",
            marginTop: "6px",
            fontSize: "11px",
            fontWeight: 600,
            color: "rgba(10,31,28,0.45)",
            letterSpacing: "0.03em",
            fontFamily: "Inter, sans-serif",
            lineHeight: 1,
          }}
        >
          {pct}%
        </span>
      </div>
    </>
  );
}