# did-url-dereferencer

An independent TypeScript implementation of
[DID URL dereferencing](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) as defined in
[W3C DID Resolution v1.0](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/) (Candidate Recommendation
Draft, 30 November 2026). It is a zero-dependency library, a command line tool and a conformance harness for
[DID-enabled applications](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dfn-did-enabled-application).
A [GoPlausible](https://goplausible.com) project, written for [ThisDID](https://thisdid.com) (see [GoPlausible and ThisDID](#thisdid-and-goplausible)).

- **Specification:** the CRD of 2026-11-30, which has the same text as editor's draft commit
  [`71af474`](https://github.com/w3c/did-resolution/commit/71af474afb0df7478786444a4d1898ee17992c4c), apart from its
  status wording. That was still the latest commit on 2026-12-09. Copies of both are in [specs/](specs/README.md). The
  CRD marks DID URL dereferencing as
  [at risk](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#issue-container-number-2).
- **Risk analysis:** [W3C DID URL Dereferencing — Risk Assessment and Proposed Remedies](did-url-dereferencing-risk-analysis.md),
  an independent technical analysis of the CRD's dereferencing feature. The evidence for its risk
  [R14](did-url-dereferencing-risk-analysis.md#r14) (escapes from the service endpoint) comes from this implementation's
  literal mode ([decision D5](#d5)).
- **Package:** `@thisdid/did-url-dereferencer` 0.1.0. It is not published to npm.
- **Licence:** [Apache-2.0](LICENSE), with a [NOTICE](NOTICE).
- **Independence:** the code is written from the spec text. The draft test suite's
  [reference client](https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/reference-client/dereference.js)
  was read for context only. It predates
  [PR #410](https://github.com/w3c/did-resolution/pull/410) and [PR #411](https://github.com/w3c/did-resolution/pull/411),
  and it differs from the current text in places.

## Contents

- [What it implements](#what-it-implements)
- [Getting started](#getting-started)
- [Library](#library)
- [Command line](#command-line)
- [DID Core 1.0 adapter (decision D29)](#did-core-1-0)
- [Decisions where the spec is silent](#decisions)
- [URL safety beyond the literal §5.3 text (decision D5)](#d5)
- [Spec gaps referred to in the code](#gaps)
- [Conformance: the WG's draft test suite](#conformance)
- [Proposed vectors (decision D30)](#proposed)
- [Security and privacy](#security)
- [Specifications](#specifications)
- [GoPlausible and ThisDID](#thisdid-and-goplausible)

<a id="what-it-implements"></a>
## What it implements

| Spec section | What | Code |
|---|---|---|
| [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) | The DID-enabled application: resolvers the DID URL User trusts, per method; handlers per strategy | [src/dereference.ts](src/dereference.ts), [src/types.ts](src/types.ts) |
| [§5.1.1 Prepare for Resolution](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) | `did-url` validation, resolver selection, option promotion | [src/dereference.ts](src/dereference.ts), [src/syntax.ts](src/syntax.ts), [src/query.ts](src/query.ts) |
| [§5.1.2 Resolve the DID](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#resolve-the-did) | `resolve(did, options)` through a resolver adapter | [src/dereference.ts](src/dereference.ts), [src/resolvers.ts](src/resolvers.ts) |
| [§5.1.3 Determine Handling Strategy](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | The seven steps, in order | [src/strategy.ts](src/strategy.ts) |
| [§5.1.4 Invoke the Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler), [§5.1.5 Use the Handler Result](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result) | Handler call, unsupported-parameter warnings, fragment application | [src/dereference.ts](src/dereference.ts), [src/fragment.ts](src/fragment.ts) |
| [§5.2 Service Selection](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm), [§5.4 PathHandler Path Matching](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm) | Choosing the service or PathHandler object | [src/selection.ts](src/selection.ts) |
| [§5.3 Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler), [§5.5 Return DID Document](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm) | The two strategies the spec defines | [src/default-service-handler.ts](src/default-service-handler.ts), [src/fetch-policy.ts](src/fetch-policy.ts) |
| [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors), [§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#errors) | Error names, and which errors continue or end processing | [src/errors.ts](src/errors.ts) |
| [§9.1 HTTP(S) Binding](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#bindings-https) | A client for any conforming resolver | [src/resolvers.ts](src/resolvers.ts) |
| [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html), [DID 1.1 §3](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#did-url-syntax), [CID 1.0 §3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution) | URI handling, DID URL syntax, fragment resolution | [src/uri.ts](src/uri.ts), [src/syntax.ts](src/syntax.ts), [src/fragment.ts](src/fragment.ts) |

Every requirement of [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) is mapped to its code and tests in [TRACEABILITY.md](TRACEABILITY.md).

<a id="getting-started"></a>
## Getting started

```sh
git clone https://github.com/GoPlausible/did-url-dereferencer.git
cd did-url-dereferencer
npm ci --ignore-scripts
npm run check          # typecheck, tests, build into lib/
npm run conformance    # the WG's draft vectors, over the network
npm run conformance:proposed   # the proposed vectors (decision D30), over the network
```

- **Where it runs:** the built library runs on Node.js 24.24.0 or later, on Cloudflare Workers and in browsers. In a
  browser, set `fetch: { redirectMode: "follow" }` ([Security](#security)).
- **Checked on 2026-12-10:** the built library ran under `wrangler dev` (workerd, without the `nodejs_compat` flag),
  in headless Chrome and on Node.js 24. In each, all 25 cases of the WG's draft suite gave the outcome the current spec
  text requires, fetching from the suite's own fixture host. A real redirect, the size cap, the time limit and the
  HTTP(S) binding resolver also behaved as described here.
- **Development:** the same Node.js version; the tests run TypeScript directly, which it supports.
- **Dependencies:** TypeScript is the only development dependency. There are no runtime dependencies.

<a id="library"></a>
## Library

```ts
import { dereference, httpBindingResolver } from "@thisdid/did-url-dereferencer";

const outcome = await dereference("did:example:123/resume.pdf?service=files", {
  // The resolvers the DID URL User trusts (§5): per DID method (byMethod), and for the others.
  resolvers: { fallback: [httpBindingResolver("https://thisdid.com/1.0/identifiers/")] },
});
if (outcome.status === "dereferenced") console.log(outcome.content, outcome.resourceUrl);
else if (outcome.status === "failed") console.log(outcome.error.name, outcome.error.detail);
```

The [spec](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result) defines no
dereferencing result structure. The `Outcome` is this library's way of "making the result available to the calling
process". It is the library's own structure, not a standard one. The two Candidate Recommendations disagree here:
[DID 1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#dfn-did-url-dereferencing) says dereferencing "returns a
resource", with inputs and outputs "defined in [DID-RESOLUTION]". The CRD's
[revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history) removed the result
"because the new DID URL dereferencing algorithm does not return a result".

| Field | Meaning |
|---|---|
| `status` | `"dereferenced"`, `"not-fetched"` (the fetch policy stopped before the request) or `"failed"` |
| `content`, `contentType` | The resource: the DID document, the selected fragment, a fetched body (JSON parsed, text decoded, other types as bytes), or what a registered handler returned |
| `resourceUrl`, `finalUrl` | The URL the Default Service Handler built and fetched, and the URL that answered after redirects |
| `resource` | What the DID URL identifies, apart from what was fetched: `{ id, primaryId }`, the DID URL and its DID ([decision D27](#d27)) |
| `promoted` | The query parameters passed to the resolver as resolution options ([decision D13](#d13)) |
| `fallback` | `true` when the DID document came back only because [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) raised an error, for example `SERVICE_NOT_FOUND` for the typo `?service=flies`: the content is not the resource the DID URL asked for ([§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm); [decision D27](#d27)) |
| `integrity` | `"not-performed"` for content fetched through a service: nothing in the DID document was checked against it ([decision D27](#d27)) |
| `error` | The error that ended dereferencing: `INVALID_DID_URL` (with its [§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#INVALID_DID_URL) type URL) or a `DEREFERENCING_ERROR_*` name. Its `cause`: the resolver's error for `RESOLUTION_ERROR`, `{ fragmentNotFound }` for a fragment that matches nothing, `{ attempts }` for `NO_SERVICE_ENDPOINTS_SUCCEED` |
| `errors` | Errors raised in [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy), reported with the returned DID document ([§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm)) |
| `warnings` | For example query parameters no handler supported ([§5.1.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler)), or a service type the application does not recognise ([decision D28](#d28)) |
| `trace` | Every step, with a link to the spec section it implements |

Options, all optional except `resolvers`:

| Option | Default | Meaning |
|---|---|---|
| `resolvers` | — | Trusted resolvers per DID method (`byMethod`) and for other methods (`fallback`): HTTP(S) binding clients (`httpBindingResolver`) or in-process functions (`functionResolver`) |
| `strategies` | `{}` | The strategy catalogue ([decision D3](#d3)): service types, PathHandler secondary types, containing properties, document properties, methods, query parameters and metadata properties that define a strategy, each with the URL of the specification that defines it |
| `handlers` | the two built-ins | Handlers per strategy, merged over `default-service` and `return-did-document`. Each receives `fetch`, which applies the whole fetch policy ([decision D28](#d28)) |
| `promote` | none | Query parameters to pass to the resolver as resolution options, for every method (`parameters`) or per method (`byMethod`) ([decision D13](#d13)) |
| `relativeRef` | `true` | Apply `relativeRef` ([decision D4](#d4)) |
| `pathMatching` | `"string"` | `"segment"` matches paths at segment boundaries ([decision D6](#d6)) |
| `safety` | `"strict"` | `"literal"` runs the exact [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) text; or switch single checks ([decision D5](#d5)) |
| `retryOnUnavailableResolver` | `false` | Try the next trusted resolver when one cannot be reached |
| `fetch` | see [Security](#security) | Schemes, destinations, time limits, size cap, redirects (`redirectMode`: `"manual"`, or `"follow"` in a browser), endpoint cap, `enabled: false` |

<a id="command-line"></a>
## Command line

```sh
node lib/bin.js "did:example:123/resume.pdf?service=files" --trace
```

| Option | Environment variable | Meaning |
|---|---|---|
| `--resolver <url>` | `DEREF_RESOLVER_DEFAULT` | Resolver HTTP(S) endpoint for every method (default `https://thisdid.com/1.0/identifiers/`) |
| `--resolver-<method> <url>` | `DEREF_RESOLVER_<METHOD>` | Endpoint for one method; repeat the flag, or comma-separate in the variable |
| `--retry` | | Try the next resolver of a method when one is unreachable |
| `--literal` | `DEREF_SAFETY=literal` | The exact [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) text ([D5](#d5)) |
| `--no-relative-ref` | `DEREF_RELATIVE_REF=false` | Ignore `relativeRef` ([D4](#d4)) |
| `--segment-matching` | `DEREF_PATH_MATCHING=segment` | Segment-boundary path matching ([D6](#d6)) |
| `--no-fetch` | `DEREF_FETCH=false` | Stop before "Dereference Resource URL" and print the resource URLs |
| `--allow-private-hosts` | `DEREF_ALLOW_PRIVATE_HOSTS=true` | Allow non-public destinations (development) |
| `--no-promote` | `DEREF_PROMOTE=false` | Do not pass `versionId` and `versionTime` to the resolver. The command line promotes them by default, because the person typing the DID URL chose them ([D13](#d13)) |
| `--did-core-1.0` | `DEREF_FORMAT=did-core-1.0` | Print the [DID Core 1.0 result](#did-core-1-0) instead of the outcome; not with `--no-fetch` or `--trace` ([D29](#d29)) |
| `--trace`, `--compact`, `-h` | | Include the trace; one-line JSON; help |

**Exit status:** 0 dereferenced, 1 dereferencing ended with an error, 2 usage or configuration error.

Before any request, the CLI also resolves each host name with DNS and refuses names that point to non-public
addresses.

<a id="did-core-1-0"></a>
<a id="d29"></a>
## DID Core 1.0 adapter (decision D29)

[DID Core 1.0 §7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing) defined
`dereference(didUrl, dereferenceOptions) → « dereferencingMetadata, contentStream, contentMetadata »`, which the CRD
removed. For applications built on it, the adapter returns that result. It is kept apart from the rest of the API,
which follows the CRD; dereferencing itself runs the CRD algorithm, and only the result takes the DID Core 1.0 form.

```ts
import { createDidCore10Dereferencer, httpBindingResolver } from "@thisdid/did-url-dereferencer";

const dereference = createDidCore10Dereferencer({ resolvers: { fallback: [httpBindingResolver("https://thisdid.com/1.0/identifiers/")] } });
const { specification, dereferencingMetadata, contentStream, contentMetadata } = await dereference("did:example:123#key-1", {});
```

- **The signature:** `dereference(didUrl, dereferenceOptions)`, unchanged, as [§7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing) requires ("do not alter the signature
  of these functions in any way"). The settings come from the factory.
- **Marked as DID Core 1.0:** every result carries `specification`, which names DID Core 1.0 [§7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing) and links it. The
  command line's `--did-core-1.0` prints that result, with `contentStream` as UTF-8 text when it decodes cleanly, or
  base64.
- **`contentStream`:** the bytes exactly as received for a fetched resource; the DID document or the selected fragment
  as JSON. Empty when dereferencing was not successful.
- **`contentMetadata`:** the DID document metadata when the content is the DID document; otherwise empty.
- **`accept`** ([§7.2.1](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-options)): passed to the
  trusted resolvers as the `accept` resolution option. The built-in HTTP(S) binding client always asks for the full
  resolution result, so with it the representation is the resolver's default; [§7.2.1](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-options) makes `accept` a SHOULD.
- **Fetching must stay on:** the adapter refuses `fetch: { enabled: false }`, because [§7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing) has no result for a
  resource that was not fetched.

Errors ([§7.2.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-metadata)): DID Core 1.0
defines `invalidDidUrl` and `notFound`, and says other values "SHOULD be registered". A DID document returned only
because of a [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) error is not the resource the DID URL asked for, so that result is unsuccessful too.

| DID Resolution outcome | DID Core 1.0 `error` |
|---|---|
| `INVALID_DID_URL` | `invalidDidUrl` |
| `RESOLUTION_ERROR` caused by the resolver's `NOT_FOUND` | `notFound` |
| `DEREFERENCING_ERROR_FAILED` because the fragment matches nothing ([D8](#d8)) | `notFound` |
| `DEREFERENCING_ERROR_SERVICE_NOT_FOUND`, the DID document returned as a fallback | `notFound` |
| `DEREFERENCING_ERROR_NO_SERVICE_ENDPOINTS_SUCCEED`, every endpoint having answered HTTP 404 or 410 | `notFound` |
| Any other error, including a fallback for another [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) error | its DID Resolution name, unchanged: a single ASCII keyword, as [§7.2.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-metadata) requires |

<a id="decisions"></a>
## Decisions where the spec is silent

Where the CRD text is silent or ambiguous, the ThisDID owner chose the options below on 2026-12-09 and 2026-12-10. These choices are
documented, so the Working Group can see what this implementation does and why. The codes appear in source comments
and error details. The spec gaps behind them (G-codes) are listed in [the next section](#gaps), and they will be
raised with the WG.

| Code | Question | Choice | Why |
|---|---|---|---|
| <a id="d3"></a>D3 | Strategies. When does a type, property, parameter or metadata property "define a handling strategy" ([§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy))? No registry lists any ([G22](#g22)). | Only strategies a specification defines: the two the CRD defines ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler), [§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm)), plus catalogue entries the application adds, each with the defining spec's URL. Defined but not handled → `HANDLER_NOT_FOUND`. Several types defining strategies → the application's `priority` order ([G12](#g12)). | Invents no strategies, and keeps `HANDLER_NOT_FOUND` for what it is meant for. The draft suite's `DIDCommMessaging` and `LinkedResource` strategies are registered only in its [harness](conformance/pr20/harness.ts), as its README asks. |
| <a id="d4"></a>D4 | Support `relativeRef`? ([§5.3 note](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler): implementers "can choose not to support" it) | Supported, with every [D5](#d5) check. The base is the constructed resource URL ([G14](#g14)). Switch: `relativeRef: false`. | It is a registered parameter ([DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#relativeRef-param)) that DID methods use (did:webvh's `#files` service). The checks make it safe to support. |
| <a id="d5-row"></a>D5 | URL safety where the [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) text has gaps ([G6](#g6), [G7](#g7), [G23](#g23)) | Three extra checks, on by default, each switchable, plus a literal mode. See [below](#d5). | Safe by default, while the WG can still reproduce the literal text's behaviour. |
| <a id="d6"></a>D6 | "Longest complete match from the beginning" ([§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm)): by character or by segment? (`/image` vs `/imagex.json`) | Literal string prefix; `pathMatching: "segment"` switches. The same rule applies to a service's `path` in [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler). | The literal reading of "the entire value of the path property must be present", until the WG decides ([G4](#g4)). |
| <a id="d7"></a>D7 | "Append the pathExtension" ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)) | Literal concatenation. | It is the text. It gives `…/image//x.json` for path `/image` with endpoint `…/image/`, and `…/rawdid.jsonl` for endpoint `…/raw` with extension `did.jsonl` ([G5](#g5)). Check [D5](#d5) (a) turns the second into an error instead of a request for the wrong resource. |
| <a id="d8"></a>D8 | A fragment that matches nothing in the DID document ([§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result)) | `DEREFERENCING_ERROR_FAILED`, with a detail. | It is the spec's error for "dereferencing cannot be completed"; [CID 1.0 §3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution) returns null here. |
| <a id="d9"></a>D9 | A map `serviceEndpoint` ([DID 1.0 §5.4](https://www.w3.org/TR/2022/REC-did-core-20220719/#services)) in the Default Service Handler ([G8](#g8)) | A failed attempt made without a request. When every endpoint has failed: `NO_SERVICE_ENDPOINTS_SUCCEED`. | A map has no "path part" to build a URL from. |
| <a id="d10"></a>D10 | Iterating endpoints ([§5.3 Select Service Endpoint](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler); [G24](#g24)) | Build and check every endpoint's URL before any request: one `PATH_NORMALIZATION_ERROR` stops before anything is fetched. Then a random start, every endpoint in turn. Success is a 2xx after at most 3 https redirects, each hop checked. Above 16 endpoints, or past the time budget → `DEREFERENCING_ERROR_FAILED` (an implementation limit). | With a random start, an error from the first endpoint is already a permitted outcome; checking first makes it deterministic. `NO_SERVICE_ENDPOINTS_SUCCEED` is raised only after every endpoint failed, as [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) requires. |
| <a id="d11"></a>D11 | Duplicated parameters ([§3.2.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#duplicate-parameter-handling)) | A [§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters) parameter other than `service` appearing twice → `INVALID_DID_URL`. Duplicate `service` → `MULTIPLE_SERVICE_PARAMETERS`, as the [Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step) defines. Unknown duplicates are ignored. | The approach [§3.2.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#duplicate-parameter-handling) suggests, except where the algorithm itself defines the case. |
| <a id="d12"></a>D12 | A deactivated DID (null document, `deactivated: true`, no error; [§5.1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#resolve-the-did); [G25](#g25)) | `DEREFERENCING_ERROR_RESOLUTION_ERROR`, carrying the deactivated metadata. | There is no document to determine a strategy from. WG issues [#353](https://github.com/w3c/did-resolution/issues/353) and [#397](https://github.com/w3c/did-resolution/issues/397) are open. |
| <a id="d13"></a>D13 | Which query parameters to promote to resolution options ([§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) step 4) | None by default: the calling application lists them, for every method or per method, and the outcome's `promoted` lists what was promoted. The command line promotes `versionId` and `versionTime` by default, with `--no-promote`. | The WG resolved on 2 July 2026 that implementers "SHOULD NOT promote parameters without explicit choice" ([minutes, second resolution](https://www.w3.org/2026/07/02-did-minutes.html#db33)); the CRD does not contain that text yet. A promoted `versionTime` can select a document that still lists a since-revoked key. On the command line, the person typing the DID URL makes that choice. |
| <a id="d14"></a>D14 | Comparing the `service` value with an `id` fragment ([§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm); [G9](#g9)) | Both sides get [RFC 3986 §6.2.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.2.1)–[§6.2.2.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.2.2) normalization, then are compared exactly. `files` and `fil%65s` match `#files`; `%23files` does not. | The RFC's equivalence for URI components, applied symmetrically. |
| <a id="d27"></a>D27 | What a result says beyond the spec, which defines no result ([§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result)) | Three fields of this library's own: `resource` (what the DID URL identifies), `integrity` (`"not-performed"` for fetched content) and `fallback` (the DID document returned because of a [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) error). | They keep apart what was identified, what was fetched, whether it was checked, and whether it is the resource asked for. |
| <a id="d28"></a>D28 | A service type the application does not recognise ([§5.1.3 Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step)) | The Default Service Handler, as the text requires, with a warning that names the type. Handlers receive a `fetch` that applies the whole fetch policy. | Refusing would break conformance; the warning lets the application's own policy treat it as an error. The policy-bound fetch makes the safe path the default for handlers an application adds. |

Other choices, made the same way:
- **No trusted resolver for the method:** `DEREFERENCING_ERROR_RESOLUTION_ERROR`, whose cause has the type
  `https://www.w3.org/ns/did#METHOD_NOT_SUPPORTED`.
- **The DID is always URL-encoded** in [§9.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#bindings-https)
  requests ([G20](#g20)).
- **Query values:** `+` in a query value is a plus sign, not a space.
- **Parameter names** are compared after percent-encoding normalization, and are case-sensitive
  ([§3.2.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#canonicalization-by-did-method)).
- **PathHandler objects** are looked for one level deep in top-level properties ([G13](#g13)).
- **A service `id` that names another DID** is matched by its fragment, as the text says, and flagged in the trace
  ([G10](#g10)).

<a id="d5"></a>
## URL safety beyond the literal §5.3 text (decision D5)

The [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)
builds a URL from input that may come from a party the application does not trust
([§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal)). Followed literally, the text lets
three kinds of input reach a resource outside the service endpoint.

**(a) The prefix check compares characters, not path segments** ([G6](#g6)).
- **The example:** endpoint `https://host/didimages` (no trailing slash), service `path` `/`, and DID URL path
  `/-evil/x`. The resource path is `/didimages-evil/x`, whose "leftmost characters" match `/didimages`.
- **The check:** the normalized path must equal the endpoint path, or continue it at a `/`.

**(b) Nothing normative says to decode before removing dot segments** ([G7](#g7)).
- **What the text says:** Normalize Path calls only [RFC 3986 §5.2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.4).
  For that algorithm `%2E%2E` is not a dot segment.
- **What runtimes do:** WHATWG URL parsers
  [treat `%2e%2e` as `..`](https://url.spec.whatwg.org/#double-dot-path-segment). So `/files/%2E%2E/secret.json` passes
  the check, and the request goes to `/secret.json`.
- **Why the text doesn't cover it:** the "after full percent-decoding" text is in a Note, and Notes are non-normative
  ([§1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#conformance)), as is [§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal).
- **The check:**
  - percent-encoded unreserved characters are decoded before dot segments are removed;
  - after full percent-decoding (with `\` read as `/`), the path is checked again;
  - so are the URL a runtime will actually send, and any path that does not decode to clean UTF-8.

**(c) `relativeRef` can change the host** ([G23](#g23)).
- **The gap:** the re-check after applying it covers only the path.
- **The example:** `relativeRef=//evil.example/files/x` is a valid relative reference
  ([RFC 3986 §4.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-4.2)). It resolves to
  `https://evil.example/files/x`, and with endpoint path `/files/` the path check passes.
- **The check:** the scheme and authority must not change. A value that is not a relative reference at all (an
  absolute URI) is refused too.

**How the checks behave:**
- **The error:** each check raises the spec's own `DEREFERENCING_ERROR_PATH_NORMALIZATION_ERROR`, marked
  `hardening: true`, so it is clear that one of these checks, not the spec text, rejected the input.
- **Literal mode:** `safety: "literal"` (`--literal` on the command line) turns all three off and runs the exact text.
  [test/default-service-handler.test.ts](test/default-service-handler.test.ts) shows each case under both settings,
  including the requests the literal text makes.
- **Single checks:** each one can be switched on its own, with
  `safety: { segmentBoundary, decodeBeforeNormalizing, sameOrigin }`.

<a id="gaps"></a>
## Spec gaps referred to in the code

The codes come from ThisDID's review of the CRD. The ThisDID owner will raise these with the WG.

| Code | Gap |
|---|---|
| <a id="g4"></a>G4 | [§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm) does not say whether "complete match" is by character or by segment ([D6](#d6)) |
| <a id="g5"></a>G5 | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) "append" gives a double slash, or none at all when the endpoint path lacks a trailing slash ([D7](#d7)). Real documents differ: the [did:webvh specification's example](https://identity.foundation/didwebvh/v1.0/#did-url-path-resolution) and the [didwebvh-ts library](https://github.com/decentralized-identity/didwebvh-ts/blob/1d2da27a9e4aceb7dcf76f0ff6d4bc9bc2c42a9a/src/did-document.ts) end the implicit `#files` endpoint with a slash, but a document whose endpoint lacks one gets a different request URL for the same DID URL. |
| <a id="g6"></a>G6 | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)'s prefix check is character-based ([D5](#d5) a) |
| <a id="g7"></a>G7 | No normative decoding before dot-segment removal ([D5](#d5) b) |
| <a id="g8"></a>G8 | Map `serviceEndpoint` values are not covered by [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) ([D9](#d9)) |
| <a id="g9"></a>G9 | How the `service` value is decoded and compared ([D14](#d14)) |
| <a id="g10"></a>G10 | An absolute service `id` from another DID matches by its fragment alone |
| <a id="g12"></a>G12 | No rule when several types of one object define strategies ([D3](#d3)) |
| <a id="g13"></a>G13 | Which objects [§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm) scans |
| <a id="g14"></a>G14 | `relativeRef`'s base: "the serviceEndpoint URL" in [§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal), "the resource URL" in [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler). This implementation follows [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler), the normative text. |
| <a id="g20"></a>G20 | [§9.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#bindings-https) appends the DID unencoded when there are no options, which is ambiguous for DIDs containing percent-encoding |
| <a id="g22"></a>G22 | No registry of handling strategies ([D3](#d3)) |
| <a id="g23"></a>G23 | `relativeRef` can change scheme or authority ([D5](#d5) c) |
| <a id="g24"></a>G24 | Per-endpoint errors and what "success" means when iterating endpoints ([D10](#d10)). [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) exercises each endpoint "until either a successful result is returned or the complete set of endpoints has been attempted"; [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors) says an error raised outside strategy determination "ends dereferencing". |
| <a id="g25"></a>G25 | A deactivated DID during dereferencing ([D12](#d12)) |
| <a id="g26"></a>G26 | A fragment inside `relativeRef` versus the DID URL's own fragment: the DID URL's wins, and the other is reported |

<a id="conformance"></a>
## Conformance: the WG's draft test suite

The DID WG's draft DID URL dereferencing suite is
[w3c/did-resolution-test-suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20), vectors 0.1.0.
[conformance/pr20/](conformance/pr20/) holds its fixtures, the harness, the results file
[implementations/ThisDID.json](conformance/pr20/implementations/ThisDID.json), and the outcome of every case under the
current spec text ([expected-crd.json](conformance/pr20/expected-crd.json)).

Results of the live run on 2026-12-09, against the suite's own fixture host:
- **Agree:** 15 of the 25 cases agree with the vectors.
- **The `service` format before [PR #410](https://github.com/w3c/did-resolution/pull/410):** 12 cases write the `service` value with `#` (`%23files`, or
  `did:test:deref%23files`). Since [PR #410](https://github.com/w3c/did-resolution/pull/410), the value is the fragment
  without `#` ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters)), so these values match no
  service. For 10 cases the outcome changes to the DID document with `DEREFERENCING_ERROR_SERVICE_NOT_FOUND`, and they never
  reach the logic they were written to test: 9 differ from the vectors, and one is skipped by its `null` expectation. The
  other 2 still agree (`service-not-found` expects that error anyway; `multiple-service-parameters` stops before service
  selection).
- **Current spec text:** all 25 results match the current spec text.

`npm run conformance` repeats the run; [test/conformance.test.ts](test/conformance.test.ts) checks the same offline.

<a id="proposed"></a>
<a id="d30"></a>
### Proposed vectors (decision D30)

[conformance/proposed/](conformance/proposed/README.md) holds
[did-urls.proposed.json](conformance/proposed/did-urls.proposed.json), version `0.2.0-proposed.1`, in the format of
the draft suite, with 90 cases:
- **All 25 cases of the draft suite**, each ported to the current text with its purpose kept, plus its `%23` form as a
  negative case.
- **33 more:** the risk analysis's proposed vectors that the current text can test, the remaining endpoint, strategy and
  error cases, the implementation choices documented above, and the URL-safety cases.
- **The 31 path-handling cases of [w3c/did-resolution#420](https://github.com/w3c/did-resolution/issues/420)**, with the
  result the current text gives and, for each, the result that open pull request
  [w3c/did-resolution#421](https://github.com/w3c/did-resolution/pull/421) proposes.

They are grouped by what decides the outcome:
- **current-spec** (42): the spec text decides. Each case runs twice, with the literal text and with the checks of
  [D5](#d5), and both must give the expected outcome.
- **implementation-policy** (8): the spec leaves it to the implementation; each case names the decision.
- **hardening** (6): the checks of [D5](#d5) refuse what the literal text lets through.
- **path-handling-issue-420** (31): the issue's cases under the exact text, run without fetching; their results under
  #421 are recorded for when it merges.
- **literal-text** (3): the same inputs under the exact text, which fetches outside the endpoint; reported to the WG as
  defects, not behaviour to require.

Live run on 2026-12-10, against the draft suite's own fixture host: all 132 runs give the expected outcome.
`npm run conformance:proposed` repeats it; [test/proposed.test.ts](test/proposed.test.ts) checks the same offline.

<a id="security"></a>
## Security and privacy

**Destinations:**
- `https:` only by default.
- No user information in URLs.
- A literal IP address must be globally reachable. That is judged by the IANA special-purpose registries
  ([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry/),
  [IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry/)), plus IPv6 only in 2000::/3.
- Local names (`localhost`, `.local`, `.internal`, `.home.arpa`) are refused.
- Every redirect hop is checked again, in the default `redirectMode: "manual"`.
- Browsers hide redirect targets from scripts, so in a browser `fetch: { redirectMode: "follow" }` is needed: the
  browser follows redirects under its own rules, and the final URL is checked again. With `"manual"`, a browser's
  redirect fails with a message that names this setting.
- Handlers an application adds receive `fetch`, which applies this whole policy ([D28](#d28)).
- What a host name resolves to is checked by `fetch.checkDestination`. The CLI uses DNS for this; in a browser or on
  Workers, the runtime's own network rules apply.

**Limits** (defaults; all configurable):
- 8 s per endpoint and 20 s in all;
- 1 MiB per response;
- 3 redirects;
- 16 endpoints.

**What is never done:**
- Nothing fetched is executed.
- No credentials are sent.
- The library keeps no cache and logs nothing.
- The user chooses the resolvers, which is also a privacy control
  ([§11.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#profiling-requesters)).
- The library never dereferences recursively. A service endpoint that is itself a DID URL fails the default
  `https:`-only policy and counts as a failed attempt. The spec text alone would follow it ("according to its
  scheme", [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)), and
  [§10.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#security-cycles-dereferencing) requires no bound.

**What the library cannot hide:** fetching a service resource tells its host, which the DID controller chose, which
resource was asked for, when, and from where. A DID controller can give each recipient a different path and read the
requests as receipts. [§11.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#profiling-requesters) covers
resolvers, not the hosts of service endpoints. `fetch: { enabled: false }` stops before the request.

<a id="specifications"></a>
## Specifications

[specs/](specs/) holds a copy of every specification and registry this implementation follows. The W3C and WHATWG
documents are PDFs printed from their official HTML (neither body publishes PDF or Markdown editions), the RFCs are in
their canonical text form, and the IANA registries are CSV. Sources and licences are listed in [specs/README.md](specs/README.md). Every link to an external specification, here
and in the code, goes to its online version.

<a id="thisdid-and-goplausible"></a>
## GoPlausible and ThisDID

This package is [GoPlausible](https://goplausible.com)'s: its repository is in [GoPlausible's GitHub organisation](https://github.com/GoPlausible), and [GoPlausible](https://goplausible.com) holds its copyright
([NOTICE](NOTICE)).
- **ThisDID:** the package is written for [ThisDID](https://thisdid.com), the universal DID resolver whose code is in
  [decentralized-identity/cloud-did-resolver](https://github.com/decentralized-identity/cloud-did-resolver), and it will
  join ThisDID's repository as a helper-tool submodule. It stays usable with any conforming resolver.
- **Default resolver:** ThisDID's resolver (`https://thisdid.com/1.0/identifiers/`) is the command line's default.
- **GoPlausible's resolver:** ThisDID routes DIDs of the `did:algo` and `did:nfd` methods to [GoPlausible](https://goplausible.com)'s resolver.

## Licence

[Apache-2.0](LICENSE). See [NOTICE](NOTICE) for the test fixtures (BSD 3-Clause) and [specs/README.md](specs/README.md)
for the licences of the copied specifications.
