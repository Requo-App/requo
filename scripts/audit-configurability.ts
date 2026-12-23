/**
 * Report-only audit of deployment-specific hardcoding.
 *
 * Reports (does not fail) literals that a self-hosted operator would otherwise
 * have to fork to change. Phase 8 of the agnosticism plan calls for enforcing
 * selected paths after each phase lands; this script is the shared detector.
 *
 * Usage:
 *   npm run audit:configurability              # enforce critical paths
 *   npm run audit:configurability -- --report-only   # report everything only
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const REPORT_ONLY = process.argv.includes("--report-only");

const ALLOWED_DIRS = new Set([
  "config",
  "docs",
  "tests",
  "node_modules",
  ".next",
  ".shrike",
]);

// Paths rendered in the default self-hosted experience. Hardcoding here is a
// real blocker, so findings in these paths fail the build. Marketing copy and
// built-in legal prose are gated off in self-hosted mode and only reported.
const ENFORCED_PREFIXES = [
  "app/(auth)/",
  "app/global-error.tsx",
  "app/help/page.tsx",
  "app/layout.tsx",
  "app/not-found.tsx",
  "components/marketing/self-hosted-landing.tsx",
  "components/providers/brand-provider.tsx",
  "components/shared/brand-",
  "components/shared/error-state.tsx",
  "components/shared/made-with-requo.tsx",
  "components/shell/auth-shell.tsx",
  "emails/templates/",
  "features/admin/forbidden-page.ts",
  "features/quotes/components/send-quote-dialog-preview.tsx",
  "lib/seo/site.ts",
  "lib/security/security-txt.ts",
  "lib/email/senders.ts",
];

const REPORTED_PREFIXES = [...ENFORCED_PREFIXES, "features/legal/components/"];

const RULES: Array<{
  name: string;
  pattern: RegExp;
  critical: RegExp[];
}> = [
  {
    name: "Requo literal",
    pattern: /\bRequo\b/,
    critical: REPORTED_PREFIXES.map((p) => new RegExp(`^${escape(p)}`)),
  },
  {
    name: "requo.app / requo.io domain",
    pattern: /requo\.(app|io)/,
    critical: REPORTED_PREFIXES.map((p) => new RegExp(`^${escape(p)}`)),
  },
  {
    name: "hardcoded AI model id",
    pattern: /\b(?:google|groq|cloudflare|nvidia|openrouter|custom):[a-zA-Z@][\w./:@-]+/,
    critical: [
      /^lib\/ai\/(?!catalog|routing-profiles|custom-provider|embedding-constants)/,
    ],
  },
  {
    name: "vendor name in admin/health UI",
    pattern: /\b(Polar|PayMongo|Resend|Mailtrap|Brevo|Supabase|Cloudflare|Groq|Gemini|NVIDIA)\b/,
    critical: [/^features\/admin\/components\/system\//, /^lib\/admin\/health-checks\.ts$/],
  },
];

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(ROOT, full).split(path.sep).join("/");
    if (
      entry.startsWith(".") ||
      entry === "node_modules" ||
      ALLOWED_DIRS.has(rel)
    ) {
      continue;
    }
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(rel);
    }
  }
  return files;
}

const findings: Array<{
  file: string;
  line: number;
  rule: string;
  text: string;
  critical: boolean;
  enforced: boolean;
}> = [];

for (const file of walk(ROOT)) {
  let contents: string;
  try {
    contents = readFileSync(path.join(ROOT, file), "utf8");
  } catch {
    continue;
  }
  for (const [index, line] of contents.split("\n").entries()) {
    // Skip comments and imports so doc references are not flagged.
    const trimmed = line.trim();
    if (trimmed.startsWith("*") || trimmed.startsWith("//") || trimmed.startsWith("/*")) {
      continue;
    }
    for (const rule of RULES) {
      if (!rule.pattern.test(line)) continue;
      const critical = rule.critical.some((prefix) => prefix.test(file));
      findings.push({
        file,
        line: index + 1,
        rule: rule.name,
        text: trimmed.slice(0, 120),
        critical,
        enforced:
          critical && ENFORCED_PREFIXES.some((prefix) => file.startsWith(prefix)),
      });
    }
  }
}

const criticalCount = findings.filter((f) => f.critical).length;
const enforcedFindings = findings.filter((f) => f.enforced);
console.log(
  `audit-configurability: ${findings.length} finding(s), ${criticalCount} in self-hosted paths (${enforcedFindings.length} enforced)`,
);
// Surface enforced/critical findings first so a capped report cannot hide them.
const ordered = [
  ...findings.filter((f) => f.enforced),
  ...findings.filter((f) => f.critical && !f.enforced),
  ...findings.filter((f) => !f.critical),
];
// In enforcing mode keep CI output focused on actionable findings; the full
// report (including informational marketing/vendor references) needs the flag.
const visible = REPORT_ONLY
  ? ordered.slice(0, 200)
  : ordered.filter((f) => f.enforced || f.critical).slice(0, 200);
for (const finding of visible) {
  console.log(
    `${finding.enforced ? "ENFORCED" : finding.critical ? "CRITICAL" : "INFO"} ${finding.file}:${finding.line} [${finding.rule}] ${finding.text}`,
  );
}
if (ordered.length > visible.length && REPORT_ONLY) {
  console.log(`... and ${ordered.length - visible.length} more`);
}

if (!REPORT_ONLY && enforcedFindings.length > 0) {
  console.error(
    "audit-configurability: deployment-specific literals in enforced self-hosted paths.",
  );
  process.exit(1);
}
