/**
 * Model-response JSON extraction and repair (defense in depth; Stage D
 * hydration re-validates everything downstream).
 */
import "server-only";

// ---------------------------------------------------------------------------
// JSON extraction/repair (defense in depth; Stage D re-validates everything)
// ---------------------------------------------------------------------------

export function extractJsonObject(text: string): string | null {
  const trimmed = text.trim();

  if (!trimmed) return null;

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  let jsonStr: string | null = null;

  if (candidate.startsWith("{") && candidate.endsWith("}")) {
    jsonStr = candidate;
  } else {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");

    if (start >= 0 && end > start) {
      jsonStr = candidate.slice(start, end + 1);
    }
  }

  if (!jsonStr) return null;

  return repairJson(jsonStr);
}

function repairJson(json: string): string {
  let result = json;

  result = result.replace(/\/\/[^\n]*/g, "");
  result = result.replace(/\/\*[\s\S]*?\*\//g, "");
  result = result.replace(/,\s*([}\]])/g, "$1");
  result = result.replace(
    /"([^"\\]*(?:\\.[^"\\]*)*)"/g,
    (match) => match.replace(/\n/g, "\\n").replace(/\r/g, "\\r"),
  );

  return result;
}

export function parseJsonSafe(jsonStr: string): unknown | null {
  try {
    return JSON.parse(jsonStr);
  } catch {
    // continue
  }

  try {
    const cleaned = jsonStr
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/\r\n/g, "\n");
    return JSON.parse(cleaned);
  } catch {
    // continue
  }

  try {
    const aggressive = jsonStr
      .replace(/'/g, '"')
      .replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":')
      .replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(aggressive);
  } catch {
    // continue
  }

  try {
    const start = jsonStr.indexOf("{");
    const end = jsonStr.lastIndexOf("}");
    if (start >= 0 && end > start) {
      const inner = jsonStr.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(inner);
    }
  } catch {
    // all attempts failed
  }

  return null;
}

