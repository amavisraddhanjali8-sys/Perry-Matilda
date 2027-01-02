import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createSecurityIncident } from "../db/enterpriseRepositories.ts";

const PROTOTYPE_POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const NOSQL_OPERATOR_PATTERN = /^\$(where|ne|gt|gte|lt|lte|in|nin|regex|expr|function|or|and)$/i;

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses such as ::ffff:127.0.0.1
  if (clean.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(clean.slice(7));
  }

  const version = isIP(clean);
  if (version === 4) {
    const parts = clean.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (version === 6) {
    if (clean === "::1" || clean === "::") return true;
    if (clean.startsWith("fe8") || clean.startsWith("fe9") || clean.startsWith("fea") || clean.startsWith("feb")) {
      return true; // Link-local fe80::/10
    }
    if (clean.startsWith("fc") || clean.startsWith("fd")) {
      return true; // Unique local fc00::/7
    }
    if (clean.startsWith("ff")) return true; // Multicast
    return false;
  }

  return false;
}

/**
 * Validates that an outbound URL is strictly http(s), contains no credentials,
 * uses standard web ports, and does not target loopback, cloud metadata, or private IP ranges.
 */
export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "80" && parsed.port !== "443") return false;

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host) return false;
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "metadata.google.internal" ||
      host === "metadata"
    ) {
      return false;
    }

    // Reject numeric/hex/octal single-integer host encodings or direct private IPs
    if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
      return false;
    }
    if (isIP(host) && isPrivateOrReservedIp(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function assertSafePublicUrlWithDns(rawUrl: string): Promise<void> {
  if (!isSafePublicUrl(rawUrl)) {
    throw new Error("URL is not permitted for outbound server requests.");
  }
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Outbound requests to private or loopback addresses are blocked.");
    }
    return;
  }
  const resolved = await dnsLookup(host, { all: true });
  if (!resolved || resolved.length === 0) {
    throw new Error("Target host could not be resolved.");
  }
  for (const record of resolved) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Target host resolves to a restricted private or loopback network address.");
    }
  }
}

// Heuristic pattern definitions for Web Application Firewall
const SQLI_PATTERNS = [
  /(\b(union(\s+all)?)\s+select\b)/i,
  /(\bselect\b.+\bfrom\b.+\bwhere\b)/i,
  /(\bor\b\s+1\s*=\s*1\b)/i,
  /(\band\b\s+1\s*=\s*1\b)/i,
  /(\b(drop|truncate|alter)\s+table\b)/i,
  /(\binsert\s+into\b.+\bvalues\b)/i,
  /(;\s*--)/i,
  /(\bexec(\s|\+)+(s|x)p\w+)/i,
  /(\binformation_schema\b)/i,
];

const XSS_PATTERNS = [
  /(<script\b[^>]*>([\s\S]*?)<\/script>)/i,
  /(javascript:[^\s"'>]+)/i,
  /((\bon\w+)\s*=\s*["'][^"']*["'])/i,
  /(<iframe\b[^>]*>)/i,
  /(<object\b[^>]*>)/i,
  /(<embed\b[^>]*>)/i,
  /(eval\s*\([^)]*\))/i,
];

const PATH_TRAVERSAL_PATTERNS = [
  /(\.\.[/\\])/i,
  /(%2e%2e[/\\])/i,
  /(\/etc\/passwd)/i,
  /(\bwin\.ini\b)/i,
  /(\bwindows[/\\]system32\b)/i,
];

const COMMAND_INJECTION_PATTERNS = [
  /(;\s*(cat|ls|rm|curl|wget|bash|sh|powershell)\s+)/i,
  /(\|\s*(cat|ls|rm|curl|wget|bash|sh|powershell)\s+)/i,
  /(\$\([^)]+\))/i,
];

const BAD_BOT_USER_AGENTS = [
  /sqlmap/i,
  /nikto/i,
  /masscan/i,
  /nmap/i,
  /acunetix/i,
  /dirbuster/i,
  /havij/i,
  /zgrab/i,
];

// In-memory DDoS Burst and Rate Tracking
interface ClientTracking {
  timestamps: number[];
  burstBlockedUntil?: number;
}
const ipTrackingMap = new Map<string, ClientTracking>();

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

function inspectStringForThreats(val: string): { threatType: string; matched: string } | null {
  for (const p of SQLI_PATTERNS) {
    if (p.test(val)) return { threatType: "SQL_INJECTION", matched: p.source };
  }
  for (const p of XSS_PATTERNS) {
    if (p.test(val)) return { threatType: "CROSS_SITE_SCRIPTING", matched: p.source };
  }
  for (const p of PATH_TRAVERSAL_PATTERNS) {
    if (p.test(val)) return { threatType: "PATH_TRAVERSAL", matched: p.source };
  }
  for (const p of COMMAND_INJECTION_PATTERNS) {
    if (p.test(val)) return { threatType: "COMMAND_INJECTION", matched: p.source };
  }
  return null;
}

function deepInspectObject(obj: unknown, maxDepth = 4): { threatType: string; matched: string } | null {
  if (maxDepth <= 0 || !obj) return null;
  if (typeof obj === "string") {
    return inspectStringForThreats(obj);
  }
  if (typeof obj === "object") {
    if (Array.isArray(obj)) {
      for (const item of obj) {
        const found = deepInspectObject(item, maxDepth - 1);
        if (found) return found;
      }
    } else {
      for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
        if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
          return { threatType: "PROTOTYPE_POLLUTION", matched: key };
        }
        if (NOSQL_OPERATOR_PATTERN.test(key)) {
          return { threatType: "NOSQL_INJECTION", matched: key };
        }
        // Skip inspecting password fields for false positives in password complexity
        if (key.toLowerCase().includes("password") || key.toLowerCase().includes("hash") || key.toLowerCase().includes("salt")) {
          continue;
        }
        const keyThreat = inspectStringForThreats(key);
        if (keyThreat) return keyThreat;
        const valThreat = deepInspectObject(val, maxDepth - 1);
        if (valThreat) return valThreat;
      }
    }
  }
  return null;
}

function isStaticOrDevAssetRequest(req: Request): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const p = req.path || "/";
  if (
    p === "/" ||
    p.startsWith("/src/") ||
    p.startsWith("/@") ||
    p.startsWith("/node_modules/") ||
    p.startsWith("/assets/") ||
    p.startsWith("/uploads/") ||
    p.startsWith("/favicon")
  ) {
    return true;
  }
  return /\.(js|mjs|cjs|ts|tsx|jsx|css|scss|map|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|eot|json|html)$/i.test(
    p
  );
}

/**
 * Enterprise Web Application Firewall & Anti-DDoS Middleware
 */
export function wafAndDdosProtection(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  const userAgent = String(req.headers["user-agent"] || "");
  const now = Date.now();

  // Never throttle or burst-count Vite dev ESM modules, HMR pings, or static assets
  if (isStaticOrDevAssetRequest(req)) {
    return next();
  }

  // 1. Check Bad Bot Signatures
  for (const botPattern of BAD_BOT_USER_AGENTS) {
    if (botPattern.test(userAgent)) {
      void createSecurityIncident({
        title: `Malicious Scanner User-Agent Blocked: ${userAgent.slice(0, 60)}`,
        severity: "HIGH",
        incidentType: "WAF_BLOCKED_ATTACK",
        description: `WAF blocked automated vulnerability scanner matching signature "${botPattern.source}".`,
        attackerIp: ip,
        userAgent,
        affectedResources: [req.path],
      }).catch(() => null);

      return res.status(403).json({
        error: "ACCESS_DENIED",
        message: "Automated vulnerability scanner signature detected. Request blocked by Innovista Shield WAF.",
      });
    }
  }

  // 2. DDoS Burst Detection & Sliding Window (for API/mutation endpoints)
  let track = ipTrackingMap.get(ip);
  if (!track) {
    track = { timestamps: [] };
    ipTrackingMap.set(ip, track);
  }

  if (track.burstBlockedUntil && now < track.burstBlockedUntil) {
    const remainingSec = Math.ceil((track.burstBlockedUntil - now) / 1000);
    return res.status(429).json({
      error: "DDoS_BURST_COOLDOWN",
      message: `Abnormal connection burst detected from this IP. Please wait ${remainingSec} seconds before retrying.`,
    });
  }

  // Filter timestamps within past 10 seconds
  track.timestamps = track.timestamps.filter((t) => now - t < 10_000);
  track.timestamps.push(now);

  // If > 180 API requests in 10 seconds -> trigger burst protection cooldown (30 seconds)
  if (track.timestamps.length > 180) {
    track.burstBlockedUntil = now + 30_000;
    void createSecurityIncident({
      title: `DDoS Burst Throttling Active for IP ${ip}`,
      severity: "MEDIUM",
      incidentType: "DDoS_BURST",
      description: `IP triggered burst threshold (${track.timestamps.length} requests in 10s). 30s cooldown enforced.`,
      attackerIp: ip,
      userAgent,
      affectedResources: [req.path],
    }).catch(() => null);

    return res.status(429).json({
      error: "RATE_LIMIT_BURST",
      message: "Connection rate exceeds safety thresholds. Temporary 30-second cooldown active.",
    });
  }

  // 3. Deep Threat Inspection (URL Query + JSON Body)
  // Inspect query string
  for (const [k, v] of Object.entries(req.query)) {
    const str = `${k}=${String(v)}`;
    const threat = inspectStringForThreats(str);
    if (threat) {
      void createSecurityIncident({
        title: `WAF Blocked ${threat.threatType} in Query Parameter`,
        severity: "CRITICAL",
        incidentType: "WAF_BLOCKED_ATTACK",
        description: `Malicious payload detected in URL query parameter "${k}". Pattern: ${threat.matched}`,
        attackerIp: ip,
        userAgent,
        affectedResources: [req.path],
      }).catch(() => null);

      return res.status(403).json({
        error: "WAF_THREAT_DETECTED",
        message: "Forbidden request: Potential attack signature identified in URL parameter.",
      });
    }
  }

  // Inspect request body
  if (req.body && typeof req.body === "object") {
    const threat = deepInspectObject(req.body);
    if (threat) {
      void createSecurityIncident({
        title: `WAF Blocked ${threat.threatType} in Request Body`,
        severity: "CRITICAL",
        incidentType: "WAF_BLOCKED_ATTACK",
        description: `Malicious payload detected in request body JSON. Pattern: ${threat.matched}`,
        attackerIp: ip,
        userAgent,
        affectedResources: [req.path],
      }).catch(() => null);

      return res.status(403).json({
        error: "WAF_THREAT_DETECTED",
        message: "Forbidden request: Unsafe payload detected by Web Application Firewall.",
      });
    }
  }

  return next();
}

/**
 * Enterprise Security Headers Middleware
 */
export function enterpriseSecurityHeaders(req: Request, res: Response, next: NextFunction) {
  const reqId = `REQ-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
  res.setHeader("X-Request-Id", reqId);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Download-Options", "noopen");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(self)");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("X-XSS-Protection", "1; mode=block");

  const isSecure =
    req.secure ||
    String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
  if (isSecure) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  // Content Security Policy (allows iframe embedding & Firebase Google Sign-In)
  const connectSrc =
    process.env.NODE_ENV === "production"
      ? "connect-src 'self' https: wss:;"
      : "connect-src 'self' https: wss: ws:;";
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https: blob:; ${connectSrc} frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://apis.google.com https://www.google.com; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors *;`
  );

  next();
}
