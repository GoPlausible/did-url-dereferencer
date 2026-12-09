/**
 * Command line DID-enabled application: `thisdid-dereference <did-url>`.
 *
 * The DID URL User sets the resolvers they trust per DID method (DID
 * Resolution v1.0 CRD §5) with flags or environment variables. `main` never
 * throws and returns the exit status: 0 dereferenced (or stopped before the
 * request with --no-fetch), 1 dereferencing ended with an error, 2 usage or
 * configuration error.
 */

import { dereference } from "./dereference.ts";
import { createDidCore10Dereferencer, type DidCore10DereferencingResult } from "./did-core-1-0.ts";
import { classifyHost } from "./fetch-policy.ts";
import { httpBindingResolver, type DidResolver } from "./resolvers.ts";
import type { DereferenceOptions, Outcome } from "./types.ts";

export const COMMAND = "thisdid-dereference";
export const DEFAULT_RESOLVER = "https://thisdid.com/1.0/identifiers/";

export const USAGE = `Usage: ${COMMAND} [options] <did-url>

Dereferences a DID URL per W3C DID Resolution v1.0 §5 and prints the outcome as JSON.
With --did-core-1.0 it prints the result in the form of DID Core 1.0 §7.2 instead.

Options:
  --resolver <url>            DID resolver HTTP(S) endpoint for every method
                              (env DEREF_RESOLVER_DEFAULT; default ${DEFAULT_RESOLVER})
  --resolver-<method> <url>   endpoint for one DID method, e.g. --resolver-web <url>
                              (env DEREF_RESOLVER_<METHOD>, e.g. DEREF_RESOLVER_WEB)
  --retry                     try the next resolver given for a method when one is unreachable
  --literal                   run the literal spec text: turn off the three URL-safety checks
                              (env DEREF_SAFETY=literal; decision D5)
  --no-relative-ref           ignore the relativeRef parameter (env DEREF_RELATIVE_REF=false; decision D4)
  --segment-matching          match PathHandler and service paths at segment boundaries
                              (env DEREF_PATH_MATCHING=segment; decision D6)
  --no-fetch                  stop before "Dereference Resource URL" and print the resource URLs
                              (env DEREF_FETCH=false)
  --no-promote                do not pass versionId and versionTime to the resolver as resolution
                              options; by default this command promotes them, because the person
                              typing the DID URL chose them (env DEREF_PROMOTE=false; decision D13)
  --did-core-1.0              print the DID Core 1.0 §7.2 result: dereferencingMetadata,
                              contentStream, contentMetadata (env DEREF_FORMAT=did-core-1.0;
                              decision D29); not with --no-fetch or --trace
  --allow-private-hosts       allow non-public destinations, for development
                              (env DEREF_ALLOW_PRIVATE_HOSTS=true)
  --trace                     include the step-by-step trace
  --compact                   print the JSON on one line
  -h, --help                  print this help

Resolvers can be repeated per method (comma-separated in the environment variable).

Exit status: 0 dereferenced, 1 dereferencing ended with an error, 2 usage or configuration error.
`;

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
  fetch?: typeof fetch;
  /** Resolves a host name to its addresses (default: node:dns). */
  lookup?: (hostname: string) => Promise<string[]>;
}

export interface ParsedArgs {
  help: boolean;
  didUrl?: string;
  resolvers: string[];
  methodResolvers: Record<string, string[]>;
  retry: boolean;
  literal: boolean;
  relativeRef: boolean;
  segmentMatching: boolean;
  fetch: boolean;
  allowPrivateHosts: boolean;
  trace: boolean;
  compact: boolean;
  promote: boolean;
  didCore10: boolean;
}

export class CliUsageError extends Error {}

function envFlag(env: Record<string, string | undefined>, name: string, fallback: boolean): boolean {
  const value = env[name];
  if (value === undefined || value === "") return fallback;
  if (/^(1|true|yes)$/i.test(value)) return true;
  if (/^(0|false|no)$/i.test(value)) return false;
  throw new CliUsageError(`${name} must be true or false, not "${value}"`);
}

function envList(value: string | undefined): string[] {
  return (value ?? "").split(",").map((v) => v.trim()).filter(Boolean);
}

export function parseArgs(argv: string[], env: Record<string, string | undefined>): ParsedArgs {
  const safety = env.DEREF_SAFETY;
  if (safety !== undefined && safety !== "" && safety !== "strict" && safety !== "literal") {
    throw new CliUsageError(`DEREF_SAFETY must be strict or literal, not "${safety}"`);
  }
  const matching = env.DEREF_PATH_MATCHING;
  if (matching !== undefined && matching !== "" && matching !== "string" && matching !== "segment") {
    throw new CliUsageError(`DEREF_PATH_MATCHING must be string or segment, not "${matching}"`);
  }
  const format = env.DEREF_FORMAT;
  if (format !== undefined && format !== "" && format !== "outcome" && format !== "did-core-1.0") {
    throw new CliUsageError(`DEREF_FORMAT must be outcome or did-core-1.0, not "${format}"`);
  }
  const args: ParsedArgs = {
    help: false,
    resolvers: envList(env.DEREF_RESOLVER_DEFAULT),
    methodResolvers: {},
    retry: false,
    literal: safety === "literal",
    relativeRef: envFlag(env, "DEREF_RELATIVE_REF", true),
    segmentMatching: matching === "segment",
    fetch: envFlag(env, "DEREF_FETCH", true),
    allowPrivateHosts: envFlag(env, "DEREF_ALLOW_PRIVATE_HOSTS", false),
    trace: false,
    compact: false,
    promote: envFlag(env, "DEREF_PROMOTE", true),
    didCore10: format === "did-core-1.0",
  };
  for (const [name, value] of Object.entries(env)) {
    const m = /^DEREF_RESOLVER_([A-Z0-9]+)$/.exec(name);
    if (m && m[1] !== "DEFAULT") args.methodResolvers[m[1]!.toLowerCase()] = envList(value);
  }
  const flagResolvers: string[] = [];
  const flagMethodResolvers: Record<string, string[]> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = () => {
      const value = argv[++i];
      if (value === undefined || value.startsWith("--")) throw new CliUsageError(`${arg} needs a value`);
      return value;
    };
    if (arg === "-h" || arg === "--help") args.help = true;
    else if (arg === "--resolver") flagResolvers.push(next());
    else if (arg.startsWith("--resolver-")) {
      const method = arg.slice("--resolver-".length);
      if (!/^[a-z0-9]+$/.test(method)) throw new CliUsageError(`${arg}: a DID method name is lowercase letters and digits`);
      (flagMethodResolvers[method] ??= []).push(next());
    } else if (arg === "--retry") args.retry = true;
    else if (arg === "--literal") args.literal = true;
    else if (arg === "--no-relative-ref") args.relativeRef = false;
    else if (arg === "--segment-matching") args.segmentMatching = true;
    else if (arg === "--no-fetch") args.fetch = false;
    else if (arg === "--allow-private-hosts") args.allowPrivateHosts = true;
    else if (arg === "--trace") args.trace = true;
    else if (arg === "--compact") args.compact = true;
    else if (arg === "--no-promote") args.promote = false;
    else if (arg === "--did-core-1.0") args.didCore10 = true;
    else if (arg.startsWith("-")) throw new CliUsageError(`unknown option ${arg}`);
    else if (args.didUrl === undefined) args.didUrl = arg;
    else throw new CliUsageError(`one DID URL only (got "${args.didUrl}" and "${arg}")`);
  }
  if (flagResolvers.length) args.resolvers = flagResolvers;
  Object.assign(args.methodResolvers, flagMethodResolvers);
  if (args.didCore10 && !args.fetch) throw new CliUsageError("--did-core-1.0 cannot be combined with --no-fetch: DID Core 1.0 §7.2 has no result for a resource that was not fetched");
  if (args.didCore10 && args.trace) throw new CliUsageError("--did-core-1.0 cannot be combined with --trace: the DID Core 1.0 result has no trace");
  return args;
}

async function nodeLookup(hostname: string): Promise<string[]> {
  const dns = await import("node:dns/promises");
  return (await dns.lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);
}

function printable(outcome: Outcome, withTrace: boolean): unknown {
  const copy: Record<string, unknown> = { ...outcome };
  if (!withTrace) delete copy.trace;
  if ("content" in copy && copy.content instanceof Uint8Array) {
    copy.content = { binary: true, byteLength: copy.content.byteLength };
  }
  return copy;
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** The DID Core 1.0 result as JSON: the content stream as UTF-8 text when it decodes cleanly, else base64. */
function printableDidCore10(result: DidCore10DereferencingResult): unknown {
  const { contentStream, ...rest } = result;
  let stream: Record<string, unknown>;
  try {
    stream = { encoding: "utf-8", byteLength: contentStream.byteLength, text: new TextDecoder("utf-8", { fatal: true }).decode(contentStream) };
  } catch {
    stream = { encoding: "base64", byteLength: contentStream.byteLength, data: base64(contentStream) };
  }
  return { ...rest, contentStream: stream };
}

export async function main(argv: string[], env: Record<string, string | undefined>, io: CliIo): Promise<number> {
  let args: ParsedArgs;
  try {
    args = parseArgs(argv, env);
  } catch (error) {
    io.stderr(`${COMMAND}: ${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    io.stdout(USAGE);
    return 0;
  }
  if (!args.didUrl) {
    io.stderr(`${COMMAND}: no DID URL given\n\n${USAGE}`);
    return 2;
  }
  const resolverOptions = io.fetch ? { fetch: io.fetch } : {};
  const make = (urls: string[]): DidResolver[] => urls.map((url) => httpBindingResolver(url, resolverOptions));
  for (const url of [...args.resolvers, ...Object.values(args.methodResolvers).flat()]) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
    } catch {
      io.stderr(`${COMMAND}: resolver endpoint "${url}" is not an http(s) URL\n`);
      return 2;
    }
  }
  const byMethod: Record<string, DidResolver[]> = {};
  for (const [method, urls] of Object.entries(args.methodResolvers)) if (urls.length) byMethod[method] = make(urls);
  const lookup = io.lookup ?? nodeLookup;
  const options: DereferenceOptions = {
    resolvers: { byMethod, fallback: make(args.resolvers.length ? args.resolvers : [DEFAULT_RESOLVER]) },
    // The person typing the DID URL chose these parameters (decision D13).
    promote: { parameters: args.promote ? ["versionId", "versionTime"] : [] },
    safety: args.literal ? "literal" : "strict",
    relativeRef: args.relativeRef,
    pathMatching: args.segmentMatching ? "segment" : "string",
    retryOnUnavailableResolver: args.retry,
    fetch: {
      enabled: args.fetch,
      allowPrivateHosts: args.allowPrivateHosts,
      ...(io.fetch ? { fetch: io.fetch } : {}),
      ...(args.allowPrivateHosts
        ? {}
        : {
            // What a host name resolves to must be public too.
            checkDestination: async (url: URL) => {
              if (classifyHost(url.hostname) !== "name") return;
              for (const address of await lookup(url.hostname)) {
                const kind = classifyHost(address.includes(":") ? `[${address}]` : address);
                if (kind !== "public-address") throw new Error(`${url.hostname} resolves to the non-public address ${address}`);
              }
            },
          }),
    },
  };
  if (args.didCore10) {
    const result = await createDidCore10Dereferencer(options)(args.didUrl);
    io.stdout(JSON.stringify(printableDidCore10(result), null, args.compact ? undefined : 2) + "\n");
    return result.dereferencingMetadata.error === undefined ? 0 : 1;
  }
  const outcome = await dereference(args.didUrl, options);
  io.stdout(JSON.stringify(printable(outcome, args.trace), null, args.compact ? undefined : 2) + "\n");
  return outcome.status === "failed" ? 1 : 0;
}
