/**
 * logger.js — structured application logger.
 *
 * In development: coloured, human-readable console output.
 * In production:  JSON-structured output (ready for log aggregators like
 *                 Datadog, CloudWatch, Papertrail).
 *
 * Levels: info | warn | error | success | debug | http
 *
 * Usage:
 *   const logger = require("../utils/logger");
 *   logger.info("Server started", { port: 5001 });
 *   logger.error("DB connection failed", err.message);
 */

const IS_DEV  = process.env.NODE_ENV !== "production";
const IS_TEST = process.env.NODE_ENV === "test";

// ─── ANSI colour codes (dev only) ─────────────────────────────────────────────
const C = {
  reset:   "\x1b[0m",
  info:    "\x1b[36m",    // Cyan
  warn:    "\x1b[33m",    // Yellow
  error:   "\x1b[31m",    // Red
  success: "\x1b[32m",    // Green
  debug:   "\x1b[35m",    // Magenta
  http:    "\x1b[34m",    // Blue
  dim:     "\x1b[2m",
};

const timestamp = () => new Date().toISOString();

// ─── Production: JSON output ───────────────────────────────────────────────────
function logJSON(level, msg, ...args) {
  const entry = {
    ts:      timestamp(),
    level,
    message: msg,
  };
  if (args.length) entry.meta = args.length === 1 ? args[0] : args;
  process.stdout.write(JSON.stringify(entry) + "\n");
}

// ─── Development: pretty output ───────────────────────────────────────────────
function logPretty(color, label, msg, ...args) {
  const ts   = `${C.dim}${timestamp()}${C.reset}`;
  const tag  = `${color}[${label}]${C.reset}`;
  const meta = args.length ? " " + args.map((a) =>
    typeof a === "object" ? JSON.stringify(a, null, 0) : a
  ).join(" ") : "";
  process.stdout.write(`${tag} ${ts} — ${msg}${meta}\n`);
}

// ─── Logger object ─────────────────────────────────────────────────────────────
const logger = {
  info: (msg, ...args) => {
    if (IS_TEST) return;
    IS_DEV
      ? logPretty(C.info,    "INFO",    msg, ...args)
      : logJSON("info",    msg, ...args);
  },

  warn: (msg, ...args) => {
    if (IS_TEST) return;
    IS_DEV
      ? logPretty(C.warn,    "WARN",    msg, ...args)
      : logJSON("warn",    msg, ...args);
  },

  error: (msg, ...args) => {
    // Always log errors, even in test, to stderr
    IS_DEV
      ? (() => {
          const ts  = `${C.dim}${timestamp()}${C.reset}`;
          const tag = `${C.error}[ERROR]${C.reset}`;
          const meta = args.length ? "\n" + args.join("\n") : "";
          process.stderr.write(`${tag} ${ts} — ${msg}${meta}\n`);
        })()
      : logJSON("error", msg, ...args);
  },

  success: (msg, ...args) => {
    if (IS_TEST) return;
    IS_DEV
      ? logPretty(C.success, "OK",      msg, ...args)
      : logJSON("info",    msg, ...args);
  },

  debug: (msg, ...args) => {
    if (!IS_DEV || IS_TEST) return;
    logPretty(C.debug, "DEBUG", msg, ...args);
  },

  /**
   * HTTP request logger — called by Morgan stream.
   * @param {string} msg — formatted log line from Morgan
   */
  http: (msg) => {
    if (IS_TEST) return;
    IS_DEV
      ? logPretty(C.http,    "HTTP",    msg.trim())
      : logJSON("http",    msg.trim());
  },
};

/**
 * Morgan-compatible write stream.
 * Plug into Morgan: morgan("combined", { stream: logger.stream })
 */
logger.stream = {
  write: (msg) => logger.http(msg),
};

module.exports = logger;
