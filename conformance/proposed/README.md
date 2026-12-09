# Proposed DID URL dereferencing vectors

[did-urls.proposed.json](did-urls.proposed.json), version `0.2.0-proposed.1`, extends the DID WG's draft dereferencing
suite, [w3c/did-resolution-test-suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) (vectors 0.1.0, commit
`6205e6e`), for the [DID Resolution v1.0 Candidate Recommendation Draft of 30 November 2026](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/)
(decision [D30](../../README.md#d30)). It keeps the suite's format: each case has an `id`, a `section`, a `didUrl` and an
`expected` result in the suite's two shapes, matched by the suite's rules. Each case adds `source` (where it comes from)
and `purpose` (what it tests); a ported case keeps the suite's own description as its purpose, unless the current text
changed it, which its `note` explains.

## How it runs

- **Resolver:** `resolutionResults` gives the resolution result per `did:test` DID: `did:test:deref` is the suite's own
  fixture, the others are new. Any other `did:test` DID gets the suite's not-found result. `byResolutionOptions` gives the
  result for given resolution options (the promotion cases).
- **Test strategies:** `testStrategies` lists the strategies a harness registers, in the way the suite defines
  `DIDCommMessaging` and `LinkedResource`. They are defined here, for testing only: the document properties
  `testPropertyA` and `testPropertyB`, the method-specific strategy for `did:test:method-specific`, the query parameters
  `testQueryA` and `testQueryB`, and the DID document metadata properties `testMetadataA` and `testMetadataB`. Every test
  handler returns `{"handler": "<strategy>"}`, plus `"id"` when it was given an object.
- **Modes:** each group lists its modes. `literal` runs the exact spec text; `strict` adds the URL-safety checks of
  [decision D5](../../README.md#d5). A case in two modes must give its expected outcome in both.
- **`configuration`:** settings a case needs, all of them choices the spec leaves to the client: `promote` (parameters
  to pass to the resolver), `relativeRef` (apply it), `pathMatching`, and `omitHandlers` (handlers left out).
- **Resources:** service endpoints point at the suite's own fixture host,
  `https://wip-abramson.github.io/did-resolution-test-suite/did-url-dereferencing/fixtures/resources/`, so the vectors run live with no new hosting.

## Groups

- **current-spec** (42 cases; modes: literal, strict): Outcomes the current spec text determines. Each case runs twice, with the literal text and with the URL-safety checks of [decision D5](../../README.md#d5), and both must give this outcome. Cases from [PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) keep their purpose, rewritten for the current text; oneOf remains only where the text allows both outcomes.
- **implementation-policy** (8 cases; modes: strict): Outcomes the spec leaves to the implementation; each case names the decision that sets it.
- **hardening** (6 cases; modes: strict): Inputs the URL-safety checks of [decision D5](../../README.md#d5) refuse before any request, where the literal text does not: see [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) and [risk analysis R15](../../did-url-dereferencing-risk-analysis.md#r15).
- **literal-text** (3 cases; modes: literal): The same inputs under the exact spec text, showing what it lets through. These outcomes are defects reported to the WG, not behaviour to require.

## The draft suite's 25 cases

Every case of the suite is here, by its purpose. The `%23` form of the `service` value, used by ten of them, also stays
as one negative case, `pr20-service-hash-prefix`.

| # | Suite case | Here | Group | What changed |
|---|---|---|---|---|
| 1 | `invalid-not-a-did-url` | `pr20-invalid-not-a-did-url` | current-spec | unchanged |
| 2 | `invalid-uppercase-method` | `pr20-invalid-uppercase-method` | current-spec | unchanged |
| 3 | `resolution-error` | `pr20-resolution-error` | current-spec | unchanged |
| 4 | `bare-did` | `pr20-bare-did` | current-spec | unchanged |
| 5 | `fragment` | `pr20-fragment` | current-spec | expected outcome updated; Narrowed to the verification method: the document's media type decides fragment processing ([CID 1.0 §3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution)), and the suite's author agreed on 2026-11-19 ([w3c/did-resolution#384](https://github.com/w3c/did-resolution/issues/384)). |
| 6 | `version-id` | `pr20-version-id` | current-spec | Promotion is set by the calling application ([§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution)); with none, versionId is ignored with a warning. The suite's resolver ignores options, so the outcome is the same either way. |
| 7 | `service-relative-param-relative-id` | `pr20-service-relative-param-relative-id` | current-spec | `did:test:deref?service=files`; Since [w3c/did-resolution PR #410](https://github.com/w3c/did-resolution/pull/410) the service value is the id's fragment without '#'. |
| 8 | `service-absolute-param-relative-id` | `pr20-service-absolute-param-relative-id` | current-spec | expected outcome updated; The original purpose (an absolute DID URL matching the relative id #files) is superseded by [PR #410](https://github.com/w3c/did-resolution/pull/410). |
| 9 | `service-relative-param-absolute-id` | `pr20-service-relative-param-absolute-id` | current-spec | `did:test:deref?service=mirror`; Since [PR #410](https://github.com/w3c/did-resolution/pull/410) the value is the fragment; it matches the absolute id did:test:deref#mirror by its fragment. |
| 10 | `service-type-defines-strategy` | `pr20-service-type-defines-strategy` | current-spec | `did:test:deref?service=didcomm` |
| 11 | `default-service-handler-ignores-relative-ref` | `pr20-default-service-handler-ignores-relative-ref` | current-spec | `did:test:deref?service=files&relativeRef=%2Fdoc.pdf`; expected outcome updated |
| 12 | `service-bare-name` | `pr20-service-bare-name` | current-spec | expected outcome updated; Narrowed to the files index: since [PR #410](https://github.com/w3c/did-resolution/pull/410) the bare fragment is the only form of the value. |
| 13 | `service-not-found` | `pr20-service-not-found` | current-spec | `did:test:deref?service=nope` |
| 14 | `multiple-service-parameters` | `pr20-multiple-service-parameters` | current-spec | `did:test:deref?service=files&service=mirror` |
| 15 | `service-path-extension` | `pr20-service-path-extension` | current-spec | `did:test:deref/files/a/report.json?service=files` |
| 16 | `service-path-dot-segments-inside` | `pr20-service-path-dot-segments-inside` | current-spec | `did:test:deref/files/a/../b.json?service=files` |
| 17 | `service-path-traversal` | `pr20-service-path-traversal` | current-spec | `did:test:deref/files/../secret.json?service=files`; expected outcome updated; The error name is DEREFERENCING_ERROR_PATH_NORMALIZATION_ERROR ([§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors)); the current section is [§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal), not 12.7.1. |
| 18 | `service-path-traversal-percent-encoded` | `pr20-service-path-traversal-percent-encoded` | hardening | `did:test:deref/files/%2E%2E/secret.json?service=files`; expected outcome updated; Check (b) of [decision D5](../../README.md#d5). The current text does not refuse this: see the literal-text group and [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14). |
| 19 | `service-path-not-prefixed` | `pr20-service-path-not-prefixed` | current-spec | `did:test:deref/other/x?service=files`; expected outcome updated; Defined since [w3c/did-resolution PR #411](https://github.com/w3c/did-resolution/pull/411) ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) Determine Resource Path). |
| 20 | `path-handler-longest-match-linked-resource` | `pr20-path-handler-longest-match-linked-resource` | current-spec | unchanged |
| 21 | `path-handler-path-service` | `pr20-path-handler-path-service` | current-spec | unchanged |
| 22 | `path-handler-segment-boundary` | `pr20-path-handler-segment-boundary` | current-spec | unchanged |
| 23 | `path-handler-root` | `pr20-path-handler-root` | current-spec | unchanged |
| 24 | `path-handler-only-type` | `pr20-path-handler-only-type` | current-spec | unchanged |
| 25 | `path-handler-tie` | `pr20-path-handler-tie` | current-spec | unchanged |

## The other cases

| Case | Group | Section | Source | Purpose |
|---|---|---|---|---|
| `pr20-service-hash-prefix` | current-spec | [§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm) | [PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) vectors 0.1.0: the '%23' form ten of its cases use, kept as a negative case | A service value written with '#' (as %23) matches no service since [PR #410](https://github.com/w3c/did-resolution/pull/410): SERVICE_NOT_FOUND, then the Default DID Document Step. |
| `all-endpoints-fail` | current-spec | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis vector 25](../../did-url-dereferencing-risk-analysis.md#v25) | Every endpoint of the selected service answers 404, so NO_SERVICE_ENDPOINTS_SUCCEED ends dereferencing. |
| `multiple-matching-services` | current-spec | [§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm) | Error coverage: MULTIPLE_MATCHING_SERVICES ([§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm)) | Two services, #x and did:test:proposed#x, match service=x: MULTIPLE_MATCHING_SERVICES, then the Default DID Document Step. |
| `known-strategy-without-handler` | current-spec | [§5.1.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler) | [risk analysis vector 8](../../did-url-dereferencing-risk-analysis.md#v8) | The service type DIDCommMessaging defines a strategy, but the client has no handler for it: HANDLER_NOT_FOUND. |
| `promotion-not-configured` | current-spec | [§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) | [risk analysis R5](../../did-url-dereferencing-risk-analysis.md#r5); [decision D13](../../README.md#d13) | Promotion is decided by the business context ([§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution)). With none configured, versionTime is not passed to the resolver and the current DID document is returned. |
| `promotion-configured` | current-spec | [§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) | [risk analysis R5](../../did-url-dereferencing-risk-analysis.md#r5); [decision D13](../../README.md#d13) | With versionTime configured for promotion, the resolver returns the document as it was at that time. |
| `relative-ref-inside` | current-spec | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | relativeRef coverage ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)); [decision D4](../../README.md#d4) | relativeRef applied (configured) resolves against the resource URL and stays inside the endpoint path. |
| `relative-ref-traversal` | current-spec | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | relativeRef coverage ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)) | relativeRef ../secret.json leaves the endpoint path; the result MUST pass Normalize Path again, which raises PATH_NORMALIZATION_ERROR before any request. |
| `fragment-on-fetched-html` | current-spec | [§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result) | A fragment on a fetched resource ([§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result)) | A fragment on a resource that is not a DID document is left to the caller ([§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result)); the fetched index is returned and the fragment is never sent. |
| `service-step-runs-before-path-handlers` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 17](../../did-url-dereferencing-risk-analysis.md#v17) | A Services Step error does not fall through to the PathHandlers Step: /image.png would match #SecuredImage, but service=nope raises SERVICE_NOT_FOUND and the DID document is returned. |
| `document-property-strategy` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 12](../../did-url-dereferencing-risk-analysis.md#v12) | The test property testPropertyA defines a strategy (Document Properties Step); its handler gets the property. |
| `document-properties-conflict` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 12](../../did-url-dereferencing-risk-analysis.md#v12) | Two test properties each define a strategy: MULTIPLE_DOCUMENT_PROPERTIES, then the Default DID Document Step. |
| `method-specific-strategy` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 13](../../did-url-dereferencing-risk-analysis.md#v13) | A test method-specific strategy for did:test:method-specific is selected by the Method-Specific Step. |
| `query-parameter-strategy` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 14](../../did-url-dereferencing-risk-analysis.md#v14) | The test parameter testQueryA requires a strategy (Query Parameters Step). |
| `query-parameters-conflict` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | Error coverage: MULTIPLE_QUERY_PARAMETERS ([§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy)) | Two test parameters each require a strategy: MULTIPLE_QUERY_PARAMETERS, then the Default DID Document Step. |
| `metadata-strategy` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 15](../../did-url-dereferencing-risk-analysis.md#v15) (strategy selection only) | The test DID document metadata property testMetadataA defines a strategy (Metadata Step). Whether to trust it is not in the draft; only the selection is tested. |
| `metadata-conflict` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | [risk analysis vector 16](../../did-url-dereferencing-risk-analysis.md#v16) | Two test metadata properties each define a strategy: MULTIPLE_METADATA_PROPERTIES, then the Default DID Document Step. |
| `path-handler-without-strategy` | current-spec | [§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy) | Error coverage: PATH_HANDLER_HANDLER_NOT_DEFINED ([§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy)) | A PathHandler in a property that defines no strategy, with no secondary type: PATH_HANDLER_HANDLER_NOT_DEFINED, then the Default DID Document Step. |
| `redirect-followed-and-checked` | implementation-policy | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis vector 21](../../did-url-dereferencing-risk-analysis.md#v21) (the allowed case) | The endpoint answers 301 to the same path with a trailing slash; the redirect is followed, every hop checked, and the index returned. The draft does not mention redirects. |
| `disallowed-scheme` | implementation-policy | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis vector 22](../../did-url-dereferencing-risk-analysis.md#v22) | An ftp: endpoint is refused by the fetch policy (https only by default) without a request. |
| `non-public-destination` | implementation-policy | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis vector 23](../../did-url-dereferencing-risk-analysis.md#v23) | An endpoint at a non-public address (10.0.0.1) is refused without a request. |
| `map-endpoint` | implementation-policy | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [gap G8](../../README.md#g8); [decision D9](../../README.md#d9) | A map serviceEndpoint has no path to build a URL from: a failed attempt made without a request, then NO_SERVICE_ENDPOINTS_SUCCEED. |
| `duplicate-version-parameter` | implementation-policy | [§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) | [decision D11](../../README.md#d11) | A [§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters) parameter given twice is INVALID_DID_URL, as [§3.2.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#duplicate-parameter-handling) suggests. |
| `deactivated-did` | implementation-policy | [§5.1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#resolve-the-did) | [gap G25](../../README.md#g25); [decision D12](../../README.md#d12) | A deactivated DID has no document to determine a strategy from: RESOLUTION_ERROR carrying the metadata. |
| `fragment-not-found` | implementation-policy | [§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result) | [risk analysis vector 3](../../did-url-dereferencing-risk-analysis.md#v3); [decision D8](../../README.md#d8) | A fragment that matches nothing in the DID document: DEREFERENCING_ERROR_FAILED ([CID 1.0 §3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution) returns null). |
| `segment-path-matching` | implementation-policy | [§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm) | [risk analysis vector 18](../../did-url-dereferencing-risk-analysis.md#v18); [decision D6](../../README.md#d6) (the switch) | With PathHandler matching at segment boundaries, /imagex.json does not match /image, so #root handles it. |
| `double-encoded-dot-segments` | hardening | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [gap G7](../../README.md#g7) | %252E%252E decodes to dot segments only on a second decoding; the full-decoding check refuses it. |
| `relative-ref-other-host` | hardening | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) (2), [gap G23](../../README.md#g23) | relativeRef //evil.example/files/x is a network-path reference that replaces the host; check (c) refuses it. |
| `relative-ref-absolute-uri` | hardening | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) (2), [gap G23](../../README.md#g23) | An absolute URI is not a relative reference ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters)); check (c) refuses it rather than let it replace scheme and host. |
| `character-prefix-escape` | hardening | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) (3), [gap G6](../../README.md#g6) | Endpoint .../root/image and extension x.json give .../root/imagex.json, a sibling outside the endpoint path that the 'leftmost characters' test accepts; the segment-boundary check refuses it. |
| `endpoint-without-trailing-slash` | hardening | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R15](../../did-url-dereferencing-risk-analysis.md#r15), [gap G5](../../README.md#g5) | Endpoint .../files (no trailing slash) and extension b.json give .../filesb.json; the segment-boundary check turns the wrong request into an error. |
| `literal-encoded-dot-segments` | literal-text | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) vectors 0.1.0, the case service-path-traversal-percent-encoded; [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) (1) | Under the literal text %2E%2E is not a dot segment, so the path check passes; the URL parser then treats it as '..' and the canary secret.json, outside the endpoint path, is fetched. |
| `literal-character-prefix-escape` | literal-text | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R14](../../did-url-dereferencing-risk-analysis.md#r14) (3), [gap G6](../../README.md#g6) | Under the literal text .../root/imagex.json passes the 'leftmost characters' test against .../root/image, so a resource outside the endpoint path is fetched. |
| `literal-endpoint-without-trailing-slash` | literal-text | [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) | [risk analysis R15](../../did-url-dereferencing-risk-analysis.md#r15), [gap G5](../../README.md#g5) | Under the literal text the extension is appended without a separator, .../filesb.json is requested, and it does not exist. |

## Running

- `npm run conformance:proposed` runs every case live, against the suite's fixture host, and prints the outcome per
  group ([run.ts](run.ts), [harness.ts](harness.ts)).
- [test/proposed.test.ts](../../test/proposed.test.ts) runs the same offline, serving the suite's resource files from
  [../pr20/fixtures/resources/](../pr20/fixtures/resources/), and checks that every case of the suite is ported.

## Licence

The cases ported from the draft suite, and the fixtures they use, come from its BSD 3-Clause licensed files (see
[../pr20/LICENSE](../pr20/LICENSE) and the [NOTICE](../../NOTICE)). Everything else here is under the repository's
[Apache-2.0](../../LICENSE) licence.
