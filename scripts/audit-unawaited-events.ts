#!/usr/bin/env tsx
/**
 * Audit: un-awaited background event sends
 *
 * Inngest event sends are async. Calling one as a bare statement (for example
 * `void sendPushInvoiceSentEvent(...)`) lets a request response finish before
 * the event is delivered, and serverless runtimes may stop the work. Inside
 * request handlers wrap the send in `after()`; inside jobs await it.
 *
 * This audit parses each source file with the TypeScript AST and flags calls
 * to `send*Event(...)` helpers from `lib/inngest/send` and `inngest.send(...)`
 * that are neither awaited nor returned.
 *
 * Exits 0 on no violations, 1 on violations.
 *
 * Usage: npx tsx scripts/audit-unawaited-events.ts
 */

import ts from "typescript";

import {
  exitIfOffenders,
  lineOf,
  readText,
  relPath,
  ROOT,
  walk,
  type Offender,
} from "./audit-lib";

const SCAN_DIRS = ["app", "components", "features", "lib"];

const EVENT_SEND_NAME = /^send[A-Za-z0-9]*Event$/;

function eventSendName(node: ts.CallExpression): string | null {
  const callee = node.expression;

  if (ts.isIdentifier(callee) && EVENT_SEND_NAME.test(callee.text)) {
    return callee.text;
  }

  if (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === "inngest" &&
    callee.name.text === "send"
  ) {
    return "inngest.send";
  }

  return null;
}

function isAwaitedOrReturned(node: ts.Node): boolean {
  let current: ts.Node = node;

  while (current.parent) {
    const parent = current.parent;

    if (ts.isAwaitExpression(parent)) return true;
    if (ts.isReturnStatement(parent)) return true;
    if (
      ts.isArrowFunction(parent) &&
      parent.body === current &&
      !ts.isBlock(parent.body)
    ) {
      return true;
    }

    // Follow a call chain such as `sendFoo().catch(...)` to its outer parent.
    if (
      (ts.isPropertyAccessExpression(parent) && parent.expression === current) ||
      (ts.isCallExpression(parent) && parent.expression === current) ||
      ts.isParenthesizedExpression(parent) ||
      ts.isNonNullExpression(parent) ||
      ts.isAsExpression(parent)
    ) {
      current = parent;
      continue;
    }

    return false;
  }

  return false;
}

export type UnawaitedEventSend = {
  line: number;
  name: string;
};

export function findUnawaitedEventSends(source: string): UnawaitedEventSend[] {
  const sourceFile = ts.createSourceFile(
    "source.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const offenders: UnawaitedEventSend[] = [];

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const name = eventSendName(node);
      if (name && !isAwaitedOrReturned(node)) {
        offenders.push({
          line: lineOf(source, node.getStart(sourceFile)),
          name,
        });
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return offenders;
}

async function main(): Promise<number> {
  const files: string[] = [];

  for (const dir of SCAN_DIRS) {
    files.push(
      ...(await walk(`${ROOT}/${dir}`, (_abs, rel) => /\.(tsx?|mts|cts)$/.test(rel))),
    );
  }

  const offenders: Offender[] = [];

  for (const file of files) {
    const source = await readText(file);
    for (const hit of findUnawaitedEventSends(source)) {
      offenders.push({
        file: relPath(file),
        line: hit.line,
        message: `${hit.name}() must be awaited or wrapped in after()`,
      });
    }
  }

  exitIfOffenders("audit-unawaited-events", offenders);
  return offenders.length > 0 ? 1 : 0;
}

main().then((code) => process.exit(code));
