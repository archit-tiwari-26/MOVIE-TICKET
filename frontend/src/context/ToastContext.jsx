/**
 * ToastContext.jsx — lightweight self-contained notification system.
 *
 * No external library. Uses a simple array of toast objects rendered
 * in a fixed stack. Toasts auto-dismiss after a configurable TTL.
 *
 * Usage:
 *   const { showToast } = useToast();
 *   showToast("Booking confirmed!", "success");
 *   showToast("Seat already taken.",  "error");
 *   showToast("Seat locked.",          "warning");
 *   showToast("Loading…",             "info");
 */

import { createContext, useContext, useState, useCallback, useRef } from "react";

const ToastContext = createContext(null);

let _idCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /**
   * Show a toast notification.
   *
   * @param {string} message   — text to display
   * @param {"success"|"error"|"warning"|"info"} type
   * @param {number} [ttl=4000] — auto-dismiss after ms
   */
  const showToast = useCallback((message, type = "info", ttl = 4000) => {
    const id = ++_idCounter;
    setToasts((prev) => [...prev, { id, message, type }]);
    timers.current[id] = setTimeout(() => dismiss(id), ttl);
    return id;
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

/* ── Toast Stack UI ─────────────────────────────────────────────────────────── */

const STYLES = {
  success: { border: "#22c55e", icon: "✓",  iconBg: "#16a34a", label: "text-green-400"  },
  error:   { border: "#ef4444", icon: "✕",  iconBg: "#dc2626", label: "text-red-400"    },
  warning: { border: "#f59e0b", icon: "!",  iconBg: "#d97706", label: "text-yellow-400" },
  info:    { border: "#6366f1", icon: "i",  iconBg: "#4f46e5", label: "text-indigo-400" },
};

function ToastStack({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "1rem",
        right: "1rem",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        maxWidth: "22rem",
        width: "100%",
      }}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const style = STYLES[toast.type] || STYLES.info;

  return (
    <div
      role="alert"
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "0.75rem",
        padding: "0.875rem 1rem",
        background: "#1a1d27",
        border: `1px solid ${style.border}40`,
        borderLeft: `3px solid ${style.border}`,
        borderRadius: "0.5rem",
        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        animation: "slideIn 0.15s ease",
      }}
    >
      {/* Icon */}
      <span style={{
        flexShrink: 0,
        width: "1.25rem",
        height: "1.25rem",
        background: style.iconBg,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "0.65rem",
        fontWeight: 700,
        color: "#fff",
        marginTop: "0.05rem",
      }}>
        {style.icon}
      </span>

      {/* Message */}
      <p style={{
        flex: 1,
        fontSize: "0.8125rem",
        color: "#e8eaf0",
        lineHeight: 1.5,
        margin: 0,
      }}>
        {toast.message}
      </p>

      {/* Close */}
      <button
        onClick={() => onDismiss(toast.id)}
        style={{
          flexShrink: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "#8b8fa8",
          fontSize: "0.75rem",
          padding: "0 0.125rem",
          lineHeight: 1,
        }}
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}

export default ToastContext;
