# W3C DID URL Dereferencing — Risk Assessment and Proposed Remedies

**Independent technical analysis by MG (@emg110) from [GoPlausible](https://goplausible.com) · December 9, 2026**

*Analysis of the [W3C DID Resolution v1.0 Candidate Recommendation Draft of November 30, 2026](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/) (the [Editor's Draft](https://w3c.github.io/did-resolution/) had no later changes as of December 9, 2026), the Working Group's discussions and the [DID Resolution Test Suite](https://github.com/w3c/did-resolution-test-suite). This is an independent technical report, not a W3C publication or endorsement.*

The W3C Working Group's meeting minutes reveal something particularly important: **the "at risk" designation was a deliberate decision to prevent unresolved DID URL dereferencing issues from blocking the standardization of DID Resolution itself** ([July 2 resolution](https://www.w3.org/2026/07/02-did-minutes.html#0fa3)).

The designation predates the adoption of the new modular architecture ([PR #344](https://github.com/w3c/did-resolution/pull/344), merged on October 13, 2026). Both the old and the new dereferencing algorithms have been considered at risk ([July 1 meeting minutes](https://www.w3.org/2026/07/01-did-minutes.html#1dac)).

However, the new architecture introduces additional challenges around interoperability, resource identification, URL construction, security, backward compatibility and conformance testing.

The assessment is that the modular architecture is fundamentally worth preserving, but its normative boundaries and minimum interoperability guarantees need considerable improvement.

---

<a id="s1"></a>
## 1. What does "at risk" officially mean?

Under the [W3C Process Document, Section 6.3.7](https://www.w3.org/policies/process/20250818/#transition-cr), a Working Group may identify features in a Candidate Recommendation as [at risk](https://www.w3.org/policies/process/20250818/#at-risk): "These features may be removed before advancement to Recommendation without requiring an Update Request." The DID Resolution Candidate Recommendation Draft is governed by that Process Document of August 18, 2025 ([DID Resolution — status of this document](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#sotd)).

It does **not** automatically mean that:

- The architecture has been rejected.
- The feature contains a proven critical vulnerability.
- The Working Group intends to abandon dereferencing.
- Existing implementations must stop supporting it.

It means that the Working Group reserves the ability to remove the feature if it cannot achieve sufficient maturity, consensus or implementation evidence. Substantive changes other than removing at-risk features require the Working Group to meet the requirements of an update request before it republishes a Candidate Recommendation Snapshot ([W3C Process Document, Section 6.3.8.1](https://www.w3.org/policies/process/20250818/#publishing-crrs)). The current draft marks both the feature and its algorithm at risk ([Issue 1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#issue-container-number-1), [Issue 2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#issue-container-number-2)).

### Possible standardization outcomes

<!-- figure: outcomes -->
```mermaid
flowchart TD
    A["DID Resolution Candidate Recommendation"] --> B["DID URL Dereferencing<br/>Feature at risk"]
    B --> C["Retained<br/>Consensus and implementation evidence"]
    B --> D["Redesigned<br/>Further specification and review"]
    B --> E["Removed<br/>Resolution advances independently"]
    classDef risk fill:#fff2d8,stroke:#bc7816,color:#573607
    classDef good fill:#e6f4ef,stroke:#25876c,color:#164c3e
    classDef base fill:#edf2f7,stroke:#71859a,color:#17304a
    class A,E base
    class B,D risk
    class C good
```

<a id="s2"></a>
## 2. Why the Working Group actually made this decision

The designation can be traced back to the Working Group meetings of [July 1](https://www.w3.org/2026/07/01-did-minutes.html) and [July 2, 2026](https://www.w3.org/2026/07/02-did-minutes.html).

On July 2, the group formally adopted the following resolution (quoted as minuted):

> Focus on moving did-resolution to CR, with DID URL Deferencing [sic] marked "At Risk"

Source: [July 2 Working Group meeting minutes, first resolution](https://www.w3.org/2026/07/02-did-minutes.html#0fa3).

This was not simply an editorial warning. It was an agreed standardization strategy.

The same meeting adopted a second resolution that matters for the security analysis below: "The did resolution algorithm will use Resolve(did, options). Language will be included to clarify the implementers SHOULD NOT promote parameters without explicit choice" ([July 2 minutes, second resolution](https://www.w3.org/2026/07/02-did-minutes.html#db33)). See [R5](#r5).

### The historical progression

<!-- figure: progression -->
```mermaid
flowchart TD
    A["By June 30, 2026 — New modular algorithm proposed<br/>A provisional 'handling strategies' section sits in the Editor's Draft; PR #344 is a full pass at it."] --> B["July 1, 2026 — Scope and security discussions<br/>Timelines, threat modelling, competing algorithms and confused-deputy attacks."]
    B --> C["July 2, 2026 — Formal at-risk decision<br/>The group prioritizes advancing DID Resolution independently."]
    C --> D["August 6, 2026 — Candidate Recommendation Snapshot<br/>The original algorithm and the provisional modular one are both published, both at risk."]
    D --> E["October 13, 2026 — New algorithm merged<br/>The modular architecture is incorporated through PR #344."]
    E --> F["October 30, 2026 — Experimental test suite proposed<br/>Initial dereferencing conformance vectors and a reference client (test suite PR #20)."]
    F --> G["November 2026 — Refinement and a new Candidate Recommendation Draft<br/>PRs #395 and #410–#415 merged; issues #377–#380 closed on November 20; draft published November 30."]
    G --> H["December 2026 — Open questions<br/>Fragment results (#384), error URLs (#405), handler definitions (PR #417); test suite PR #20 still open."]
    classDef focus fill:#fff2d8,stroke:#bc7816,color:#573607
    class C focus
```

Primary evidence: [July 1 meeting minutes](https://www.w3.org/2026/07/01-did-minutes.html), [July 2 meeting minutes](https://www.w3.org/2026/07/02-did-minutes.html), [PR #344](https://github.com/w3c/did-resolution/pull/344), [test suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20), [PR #395](https://github.com/w3c/did-resolution/pull/395), [PR #410](https://github.com/w3c/did-resolution/pull/410), [issues #377](https://github.com/w3c/did-resolution/issues/377)–[#380](https://github.com/w3c/did-resolution/issues/380), [issue #384](https://github.com/w3c/did-resolution/issues/384), [issue #405](https://github.com/w3c/did-resolution/issues/405), [PR #417](https://github.com/w3c/did-resolution/pull/417).

The discussions reveal four motivating factors:

- The Working Group wanted to meet its Candidate Recommendation timeline.
- The original and proposed dereferencing algorithms had competing architectural assumptions.
- Security and threat-modelling work remained outstanding at the time.
- The new algorithm required further refinement and practical implementation experience.

Will Abramson explicitly supported advancing resolution first and completing the dereferencing work afterward: "We fully intend to make another CR that will replace this one" ([July 1 meeting minutes](https://www.w3.org/2026/07/01-did-minutes.html#e260)). The confused-deputy discussion was led by Joe Andrieu the same day ([July 1 meeting minutes](https://www.w3.org/2026/07/01-did-minutes.html#0511)).

There is also a fifth concern, still explicitly reflected in the current specification: the Working Group "is seeking feedback from implementers regarding the value of the feature as defined by this specification" ([Issue 1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#issue-container-number-1), [Issue 2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#issue-container-number-2)).

That is a broader question than whether it can technically be implemented.

---

<a id="s3"></a>
## 3. The November meeting reveals the fundamental disagreement

The [November 12, 2026 Working Group meeting](https://www.w3.org/2026/11/12-did-minutes.html) is particularly revealing because it addresses the problems remaining **after the new architecture had already been merged**.

Four important positions emerged:

| Participant | Position expressed |
|---|---|
| Markus Sabadello (not present at this meeting) | His issues [#377](https://github.com/w3c/did-resolution/issues/377) ("Dereferencing algorithm defines no results"), [#378](https://github.com/w3c/did-resolution/issues/378) (dereferencing options removed), [#379](https://github.com/w3c/did-resolution/issues/379) (dereferencing metadata removed) and [#380](https://github.com/w3c/did-resolution/issues/380) (dependence on the context of execution) were marked "pending close" at the meeting ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#96af)) and closed on November 20. In [Issue #384](https://github.com/w3c/did-resolution/issues/384) he asks the specification to say that `did:ex:123#key-1` identifies a verification method and that "the result of dereferencing this DID URL is exactly that verification method" ([comment of November 11](https://github.com/w3c/did-resolution/issues/384#issuecomment-6790387268)). |
| Will Abramson | The direction adopted with [PR #344](https://github.com/w3c/did-resolution/pull/344) means "we are not explicitly defining … results from an algorithm"; he acknowledged the "grey zone" of a test suite that checks results the specification does not define ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#96af)). Because every DID parameter is optional, "non-interoperability is just kind of baked in" ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#62f8)). |
| Stephen Curran | Presented [PR #395](https://github.com/w3c/did-resolution/pull/395) (merged on November 16): handlers may process strategy-independent parameters such as `relativeRef`, with the security risks stated. Extensions, "by definition, make interoperability harder" ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#62f8)). |
| Manu Sporny | On the test suite: "Just build something, put it out there, and see if you can get two implementers to implement against it" ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#11e6)). He supported [PR #395](https://github.com/w3c/did-resolution/pull/395) and accepted optional `relativeRef` support as "a market-based decision" ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#62f8)). |

Will Abramson said the chairs feel that the group "understands that and is happy with that direction"; Ted Thibodeau answered that "accepting as necessary" fit him better than "happy" ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#96af)). The discussion nevertheless exposed unresolved questions concerning how conformance could actually be demonstrated.

Abramson also explicitly requested implementations against which the proposed dereferencing test suite could be validated ([November 12 meeting minutes](https://www.w3.org/2026/11/12-did-minutes.html#09df); again under "[Next Time: Test Suite](https://www.w3.org/2026/11/12-did-minutes.html#5824)").

This brings us to the central architectural problem identified in this assessment:

**The new specification attempts to standardize the process of dereferencing without sufficiently standardizing the observable outcome of dereferencing.**

That is a difficult foundation on which to build a universal interoperability standard.

---

<a id="s4"></a>
## 4. Risk assessment overview

The following is an engineering risk assessment, not an official W3C risk register. Severity reflects the potential consequences; likelihood reflects an assessment of the current design's exposure, rather than measured incident probabilities. Where a risk was reproduced or follows directly from the normative text, that is stated in its section.

### Risk matrix

<!-- figure: riskmatrix -->
| Severity ↓ / Likelihood → | Low | Medium | High |
|---|---|---|---|
| Critical | — | [R5](#r5), [R6](#r6), [R7](#r7) | [R1](#r1), [R3](#r3), [R4](#r4), [R14](#r14) |
| High | — | [R9](#r9) | [R2](#r2), [R8](#r8), [R11](#r11), [R15](#r15) |
| Moderate–high | [R10](#r10) | [R12](#r12) | [R13](#r13) |

*Priority categories: critical, high and moderate–high. Matrix categories correspond to the severity labels in the risk register below.*

| ID | Risk | Severity | Likelihood |
|---|---|---|---|
| [R1](#r1) | Undefined dereferencing outcome | Critical | High |
| [R2](#r2) | Fragment dereferencing and verification method ambiguity | High | High |
| [R3](#r3) | Handler fragmentation | Critical | High |
| [R4](#r4) | Insufficient conformance evidence | Critical | High |
| [R5](#r5) | Confused deputy and historical key manipulation | Critical | Medium |
| [R6](#r6) | Resource integrity and downgrade attacks | Critical | Medium |
| [R7](#r7) | Handler execution, SSRF and unintended actions | Critical | Medium |
| [R8](#r8) | Breaking backward compatibility with DID Core and existing resolvers | High | High |
| [R9](#r9) | Path matching and normalization ambiguity | High | Medium |
| [R10](#r10) | Resolver trust and metadata manipulation | Moderate–high | Low |
| [R11](#r11) | Increased client-side implementation complexity | High | High |
| [R12](#r12) | Cyclic dereferencing and resource exhaustion | Moderate–high | Medium |
| [R13](#r13) | Privacy and correlation | Moderate–high | High |
| [R14](#r14) | Divergent URL parsing and escapes from the service endpoint | Critical | High |
| [R15](#r15) | URL joining and resolver-dependent service endpoints | High | High |

---

<a id="s5"></a>
## 5. Architectural and interoperability risks

<a id="r1"></a>
### R1. Undefined dereferencing outcome

**Critical — fundamental specification problem**

The old architecture had a clearly observable contract, defined in [DID Core v1.0, Section 7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing) and repeated in the [Candidate Recommendation Snapshot of August 6, 2026](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing):

```typescript
dereference(didUrl, options): {
    dereferencingMetadata,
    contentStream,
    contentMetadata
}
```

The new architecture treats invoking a handler and applying its result to the application context as the expected behavior: "The expected side effect of dereferencing is the invocation of a handler that applies any retrieved resource to the current context. The interfaces for such handlers are outside the scope of this specification" ([DID Resolution — §5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing); [PR #344](https://github.com/w3c/did-resolution/pull/344)). The revision history states the removal outright: the dereferencing result data structure and its `application/did-url-dereferencing` media type "are removed because the new DID URL dereferencing algorithm does not return a result" ([revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history)).

This now conflicts with the higher-level specification. [DID v1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#dfn-did-url-dereferencing) still defines DID URL dereferencing as a process that "returns a resource", and states that "the inputs and outputs of this process are defined in [DID-RESOLUTION]". The two Candidate Recommendations disagree on whether dereferencing has an output at all.

Consider three implementations processing the same DID URL:

```text
did:example:alice#key-1
```

<!-- figure: outcomesambiguity -->
```mermaid
flowchart TD
    A["Identical DID URL<br/>did:example:alice#key-1"] --> B["Application A<br/>Returns DID document"]
    A --> C["Application B<br/>Returns verification key"]
    A --> D["Application C<br/>Displays highlighted key"]
    B --> E["Different observable outcomes"]
    C --> E
    D --> E
    classDef risk fill:#fff2d8,stroke:#bc7816,color:#573607
    class E risk
```

*Under the current ambiguity, determining whether these implementations are semantically interoperable becomes difficult.*

These are all potentially useful application behaviors, but they are not equivalent dereferencing results. The draft test suite shows the ambiguity: its `fragment` vector accepts either the whole DID document or the verification method as the expected result ([test vectors](https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/fixtures/did-urls.json)). Its author has since agreed in the pull request that "The result should be the verificationMethod" ([comment of November 19](https://github.com/w3c/did-resolution-test-suite/pull/20#issuecomment-7013409122)), but the specification text does not yet say so.

The third application might internally obtain exactly the same verification method as the second, but the specification needs to distinguish that resource-identification step from its presentation.

The draft does fix some observable points: the selected strategy, the errors of [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors), and, after an error during strategy determination, the DID document returned together with those errors ([§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm)). What it leaves open is the result of applying a fragment and the output of every handler other than Return DID Document.

Without a defined outcome, a standard consumer cannot reliably determine:

- What resource was actually identified.
- What representation was retrieved.
- Whether dereferencing succeeded completely.
- Whether a returned DID document is the requested resource or a fallback after an error ([§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm)).
- Whether integrity verification took place.
- Whether an error occurred before application-specific processing.
- What happens when the DID is deactivated: [§5.1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#resolve-the-did) says only "If appropriate, return without further processing" with a resolution error; the related resolution issues [#353](https://github.com/w3c/did-resolution/issues/353) and [#397](https://github.com/w3c/did-resolution/issues/397) remain open.

Errors are not portable either. The fourteen errors of [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors) have no URLs ([issue #405](https://github.com/w3c/did-resolution/issues/405)), while [§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#errors) recommends [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) and requires the `type` of such an error object to be a URL. As drafted, a dereferencing error cannot be conveyed in the form the specification itself recommends.

This is not an argument for forcing every language or application to implement an identical API. It is an argument for standardizing **semantic outcomes**, independently of API signatures.

<a id="r2"></a>
### R2. Fragment dereferencing and verification method ambiguity

**High — cryptographic interoperability**

This is an explicitly documented disagreement in [Issue #384](https://github.com/w3c/did-resolution/issues/384), opened on October 24 and discussed again on [November 11](https://github.com/w3c/did-resolution/issues/384#issuecomment-6790387268).

Markus Sabadello argues that a URL such as:

```text
did:example:123#key-1
```

identifies a specific verification method, not the entire DID document and not the application action performed using that method ([Issue #384](https://github.com/w3c/did-resolution/issues/384)).

His argument has strong foundations in existing standards:

**[RFC 3986, Section 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5):** A fragment identifies a secondary resource. Its interpretation depends on the primary resource's media type.

**[DID v1.1, Appendix E.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#application-did) and [Controlled Identifiers v1.0, Section 3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution):** The `application/did` media type registration points fragment resolution to the Fragment Resolution algorithm of Controlled Identifiers, which selects the map whose `id` matches the fragment.

**[Controlled Identifiers v1.0, Section 3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method):** Retrieving a verification method involves binding it to its controller and to the applicable verification relationship. Issue #384 cites this algorithm.

For example:

```json
{
  "id": "did:example:alice",
  "verificationMethod": [
    {
      "id": "did:example:alice#authentication-key",
      "type": "Multikey"
    },
    {
      "id": "did:example:alice#assertion-key",
      "type": "Multikey"
    }
  ],
  "authentication": [
    "did:example:alice#authentication-key"
  ],
  "assertionMethod": [
    "did:example:alice#assertion-key"
  ]
}
```

A verifier must not treat obtaining this DID document as equivalent to obtaining a specific authorized verification method.

Consider the consequences for authentication, VC verification, delegated signatures, DIDComm encryption and post-quantum signatures.

A poorly designed consumer might select the wrong key or fail to validate the required verification relationship.

The fragment semantics therefore already exist. What is missing is a step in [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) that applies them and states the result. The draft's own overview still says the algorithm "shows how a DID-enabled application can follow a fragment (e.g., #key-1) to extract a particular verification method" ([§1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#implementer-overview)), while [§5.1.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#use-the-handler-result) lists applying a fragment only as one of several things the final step "might involve". The previous algorithm had such a step ([Candidate Recommendation Snapshot, §5.4.2](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing-algorithm-fragment)).

The new draft does not require consumers to make those mistakes, but its underspecified resource boundary makes inconsistent implementations more likely.

The severity is high rather than critical because the semantics are already defined by [DID v1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#application-did) and [Controlled Identifiers](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution) and the remedy is to reference them ([Remedy 3](#remedy-3)); until then, implementations can still diverge.

**Assessment:** Sabadello's distinction is technically justified. Identifying a resource, retrieving it, authorizing its use and applying it are four separate operations.

<a id="r3"></a>
### R3. Handler fragmentation

**Critical — ecosystem fragmentation**

The seven-step strategy determination ([§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy)) is extensible, but the strategy definitions and supported handlers can differ between implementations.

Imagine this DID document:

```json
{
  "id": "did:example:alice",
  "service": [{
    "id": "#files",
    "type": [
      "PathHandler",
      "VerifiableFileService"
    ],
    "path": "/files/",
    "serviceEndpoint": "https://storage.example/alice/"
  }]
}
```

`VerifiableFileService` here represents a hypothetical extension that requires verifying a resource's cryptographic digest.

Now consider:

| Application | Supported capabilities | Behavior under the current draft |
|---|---|---|
| A | Knows the extension and implements its handler | Retrieves and verifies the file |
| B | Knows the strategy but lacks its handler | `DEREFERENCING_ERROR_HANDLER_NOT_FOUND` ([§5.1.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler)) |
| C | Does not recognize the extension's strategy | Must use the generic Default Service Handler ([Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step)) |

The third behavior is not optional. The [Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step) says: "If one of the selected service's types, other than PathHandler, defines a handling strategy, set the strategy to that strategy. Otherwise, set the strategy to the Default Service Handler strategy." An application that does not recognize `VerifiableFileService` is required to retrieve the file without verification, and may treat it as equivalent to the verified resource from Application A.

This is a mandated **semantic downgrade**.

The downgrade concerns service objects. For a `PathHandler` object selected by path, the [PathHandlers Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathhandlers-step) uses the strategy of a secondary type, otherwise the strategy that the containing DID document property defines for it; for the `service` property that is again the Default Service Handler. Only when neither defines one does it raise `DEREFERENCING_ERROR_PATH_HANDLER_HANDLER_NOT_DEFINED`, and processing then continues to the Default DID Document Step, which returns the DID document with that error.

Two further gaps widen the divergence:

- **Several strategy-defining types.** The [Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step) says "If one of the selected service's types … defines a handling strategy", without saying which one wins when several do.
- **Map endpoints.** The forced fallback also applies to a service whose `serviceEndpoint` is a map, such as a DIDComm messaging service in an application that does not recognize its type. The [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) covers a single value and an array of values, not a map, although [DID Core v1.0](https://www.w3.org/TR/2022/REC-did-core-20220719/#services) allows maps. The outcome is undefined.

The draft explicitly fails when a determined strategy has no implementation ([§5.1.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler)). However, behavior diverges earlier, during strategy determination, when applications recognize different extension definitions; and for services, the unrecognized case is required to fall back.

Extensibility itself is not the problem. The absence of a sufficiently strong extension negotiation and mandatory-processing mechanism is.

<a id="r4"></a>
### R4. Insufficient conformance evidence

**Critical — directly threatens standardization**

This is probably the most immediate practical reason why the at-risk designation remains justified.

The published [implementation report](https://w3c.github.io/did-resolution-test-suite/), run on December 9, 2026, covers the HTTP(S) binding, DID resolution and the at-risk resolution statements. It contains no dereferencing tests. The dereferencing suite remains an open proof of concept ([test suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20), opened on October 30, 2026).

The draft's exit criteria require "at least two independent interoperable implementations of every feature" ([status of this document](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#sotd)).

#### Dereferencing standardization readiness

<!-- figure: readiness -->
- [x] Core algorithm proposed
- [x] Experimental reference client
- [x] Initial 25 test vectors
- [ ] Stable outcome semantics
- [ ] Comprehensive normative test coverage
- [ ] Two independent interoperable implementations demonstrated
- [ ] Completed security and interoperability evidence

*Assessment based on the public artifacts inspected. Unchecked items have not been established by the available public evidence.*

The proposed test suite (vectors version 0.1.0, [test vectors](https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/fixtures/did-urls.json)) has several structural limitations:

- **Several outcomes accepted.** 7 of the 25 vectors accept more than one outcome, among them the fragment case ([R1](#r1)).
- **Older specification behavior.** 12 of the 25 vectors write the `service` value with `#`, as the draft allowed before [PR #410](https://github.com/w3c/did-resolution/pull/410) (merged on November 20): 11 as `%23files` and the like, 1 as `did:test:deref%23files`. Since that change the value is the service id's fragment without `#` ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters), [§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm)), so these values match no service. For 10 vectors that changes the outcome (9 now contradict their expectation, 1 has none); the other 2 are unaffected (one expects `SERVICE_NOT_FOUND` anyway, the other has two `service` parameters and never reaches service selection). Both path-traversal vectors are among the 10, so neither reaches the path check.
- **Names and sections the draft does not have.** Two vectors expect `DEREFERENCE_ERROR_PATH_NORMALIZATION_ERROR`, a name the specification does not define ([§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors) uses `DEREFERENCING_ERROR_…`), and three cite a section "12.7.1" that the draft does not have (one in its section field, two in their notes).
- **Coverage gaps.** No vector has a strategy selected by the [Document Properties](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#document-properties-step), [Method-Specific](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#method-specific-step), [Query Parameters](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#query-parameters-step) or [Metadata](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#metadata-step) steps (one checks that `versionId` selects none). Eight of the fourteen errors of [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors) appear in no vector, and a ninth, `PATH_NORMALIZATION_ERROR`, only under the misspelled name.
- **Self-reported results.** Applications self-report results instead of necessarily being invoked directly by a common test harness.
- **No independent evidence yet.** Independent implementation evidence is not yet established in the published report.

The specification text also carries stale statements that mislead implementers and test authors:

- [§1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#implementer-overview) says the algorithm shows how to follow a fragment, which it no longer does ([R2](#r2)).
- [§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#errors) still describes `REPRESENTATION_NOT_SUPPORTED` through "the accept DID URL dereferencing option", and `INVALID_OPTIONS` through options "provided for DID Resolution or DID URL dereferencing", although dereferencing options no longer exist.
- [§1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#conformance) defines a "conforming DID URL dereferencer", while [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) binds "DID-enabled applications".
- The [revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history) records that the Snapshot added the `verificationRelationship` dereferencing option, but not that it was removed.
- In related documents, the "Fragment" section of [DID v1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#fragment) sends readers to the "Decentralized Identifier Resolution (DID Resolution) v0.3 specification" for how to dereference a DID fragment, which the current draft no longer defines; and [DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#did-dereferencing-metadata) still registers dereferencing metadata for a structure that no longer exists.

The November 12 discussion directly acknowledges that the test suite needs observable results even though the specification deliberately does not define a universal result structure ([minutes](https://www.w3.org/2026/11/12-did-minutes.html#96af)).

That is the most significant methodological weakness: **the tests cannot be more normative than the specification they are intended to validate.**

---

<a id="s6"></a>
## 6. Security risks

Some of the following threats already existed under the old dereferencing model. The modular architecture changes where these threats must be mitigated and potentially expands the number of components responsible for mitigating them.

The Working Group is developing a separate [DID Threat Model](https://w3c.github.io/did-threat-model/), at the time of writing an editor's draft. The current resolution specification also includes [security considerations](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#security-considerations) and [privacy considerations](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#privacy-considerations). These are useful foundations, but not proof that every new handler architecture has been secured.

<a id="r5"></a>
### R5. Confused deputy and historical key manipulation

**Critical — authentication and authorization**

This risk is not speculative in origin. It was specifically discussed by Joe Andrieu during the [July 1 Working Group meeting](https://www.w3.org/2026/07/01-did-minutes.html#0511).

Suppose a DID controller rotates a compromised key.

#### Historical key selection risk

<!-- figure: historicalkey -->
```mermaid
flowchart LR
    A["Dec 1<br/>Key A active"] --> B["Dec 5<br/>Key A revoked / removed<br/>Key B active"] --> C["Dec 9<br/>Key B active"]
    C -. "Untrusted historical version request" .-> A
    classDef risk fill:#fce8e8,stroke:#b33b3b,color:#822525
    classDef good fill:#e6f4ef,stroke:#25876c,color:#164c3e
    class A risk
    class B,C good
```

*Illustrative timeline: a historical document can legitimately contain an old key, without that key being authorized for present-day authentication.*

An untrusted proof or authentication request could refer to a historical DID document version containing Key A, for example `did:example:alice?versionTime=2026-12-01T00:00:00Z#key-a`.

If the application blindly promotes the supplied `versionTime` or `versionId` parameter into its resolution options, it might retrieve the old key instead of applying the current authorization policy.

For current authentication, that could allow a compromised or revoked key to be incorrectly accepted.

Historical signature verification is different: it may legitimately need an older version, but the relevant time must be justified by the verifier's policy and trustworthy evidence.

On July 2 the Working Group resolved that "Language will be included to clarify the implementers SHOULD NOT promote parameters without explicit choice" ([July 2 minutes, second resolution](https://www.w3.org/2026/07/02-did-minutes.html#db33)). The current draft contains no such requirement:

- [§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution) leaves promotion to "the business context in which the DID-enabled application is executing the algorithm";
- [§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters) says only that applications "are advised to not pass DID parameters they do not understand to a DID Resolver".

Neither is a normative SHOULD NOT, and neither distinguishes a DID URL received from an untrusted party from one the application constructed itself.

One protection already exists for verifiers that retrieve keys with the Retrieve Verification Method algorithm of [Controlled Identifiers v1.0, Section 3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method). That algorithm dereferences the verification method URL without its fragment and requires the document's `id` to match that URL, so the example above fails with `INVALID_CONTROLLED_IDENTIFIER_DOCUMENT_ID`. The exposure is in applications that obtain keys through generic DID URL dereferencing instead.

The new design improves this aspect by placing the promotion decision with the application.

The remaining risk is that the security policy necessary to make the decision correctly is not sufficiently standardized, and that the language the group resolved to add is not in the draft.

<a id="r6"></a>
### R6. Resource integrity and downgrade attacks

**Critical — resource authenticity**

A valid DID document does not automatically make every resource retrieved through its services trustworthy.

Consider:

```json
{
  "id": "#contracts",
  "type": "PathHandler",
  "path": "/contracts/",
  "serviceEndpoint": [
    "https://storage-a.example/",
    "https://storage-b.example/"
  ]
}
```

The new default service handler supports endpoint selection and failover. It assumes the endpoints are equivalent: "Since each value in the array is expected to resolve to the same set of resources …, successfully dereferencing any one of them is sufficient" ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)).

However, successful transport-level retrieval does not prove that two endpoints return identical, authentic or equally recent resources.

<!-- figure: mirrors -->
```mermaid
flowchart TD
    A["Same DID URL<br/>/contracts/delegation.json"] --> B["Endpoint A<br/>Authentic delegation<br/>Limit: $100"]
    A --> C["Endpoint B<br/>Altered or stale delegation<br/>Limit: $10,000"]
    classDef good fill:#e6f4ef,stroke:#25876c,color:#164c3e
    classDef risk fill:#fce8e8,stroke:#b33b3b,color:#822525
    class B good
    class C risk
```

*Both endpoints could return HTTP 200. Transport success is not cryptographic verification.*

In this hypothetical example, a consumer without content integrity verification cannot reliably establish whether the retrieved delegation is the authorized one.

The handler also starts from a randomly picked endpoint ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)). An attacker who controls one mirror is therefore served to a share of requests, and two runs of the same DID URL can return different content. Errors are not deterministic either. [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) requires that each endpoint be "exercised until either a successful result is returned or the complete set of endpoints has been attempted", while [§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors) says that any error raised outside strategy determination "ends dereferencing". Read together, a path normalization error on the randomly chosen first endpoint ends dereferencing even when another endpoint would have succeeded.

Neither DID Core nor DID Resolution defines a mechanism that binds a resource reached through a service to a digest. The `hl` parameter of [DID Core v1.0](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-parameters) (non-normative, registered in [DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#hl-param)) is "a resource hash of the DID document", not of the resources its services point to. The registered `linkedResource` property carries a `proof` value whose meaning is defined only by an external specification ([Remedy 9](#remedy-9)).

For post-quantum identity systems, verifiable delegation, financial authorization or agent identity, this distinction is essential.

Generic dereferencing does not need to make every resource cryptographically immutable. But when an application requires verified content, the handler must not downgrade that requirement to ordinary retrieval.

<a id="r7"></a>
### R7. Handler execution, SSRF and unintended actions

**Critical — infrastructure and agent security**

A DID document is externally supplied data. Even an authentic document can be controlled by a malicious party.

Its service endpoints and handler declarations must therefore not be treated as trusted executable instructions.

A vulnerable server-side dereferencing implementation could be induced to access:

- Private infrastructure or internal APIs.
- Cloud instance metadata services.
- Local files or privileged URI schemes.
- Unauthorized external services.
- Endpoints requiring credentials available to the dereferencing server.

This is the classic SSRF problem, expanded by the ability to recursively dereference resources using different schemes and handlers.

The draft does not address it. Its [security considerations](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#security-considerations) contain no text on server-side request forgery, private-network destinations, URI-scheme restrictions or redirects. Its only guidance on constructing request URLs is the non-normative path-traversal section ([§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal)). The [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) says only to "Dereference the resulting resource URL according to its scheme". [R14](#r14) shows that even the path containment it does require can be escaped.

There is also a larger concern for agentic applications.

Imagine a custom strategy whose handler can perform blockchain operations, send messages or invoke MCP tools. The distinction between following a reference and executing an authorized operation becomes extremely important.

<!-- figure: authorization -->
```mermaid
flowchart TD
    A["Untrusted DID URL and DID document"] --> B["Handler selection"]
    B --> C["Independent capability and authorization policy"]
    C --> D["Read-only retrieval<br/>Permitted by policy"]
    C --> E["Signing / payment<br/>Separate authorization required"]
    classDef risk fill:#fff2d8,stroke:#bc7816,color:#573607
    class C,E risk
```

The default HTTPS handler specifies retrieval using GET ("for an https URL, perform a GET operation on that URL", [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)); the specification does not mandate executing financial transactions or importing arbitrary executable handlers. It also states that DID URL dereferencing does not involve any authentication or authorization functionality ([§10.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#authentication)).

The risk arises from how implementations extend the architecture.

**A DID document may describe how to access a capability, but it must never independently authorize its invocation.**

That is especially relevant to agentic infrastructure.

---

<a id="s7"></a>
## 7. Compatibility, implementation and operational risks

<a id="r8"></a>
### R8. Breaking backward compatibility with DID Core and existing resolvers

**High — existing ecosystem compatibility**

The original DID Core v1.0, published as a W3C Recommendation on July 19, 2022, explicitly defines ([Section 7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing)):

```typescript
dereference(didUrl, dereferenceOptions) →
    « dereferencingMetadata,
      contentStream,
      contentMetadata »
```

This is not merely a convention adopted by a few implementations. It is part of the published DID Core Recommendation, which states that "All conforming DID resolvers implement the following function".

The new DID Resolution architecture removes that standardized interface. DID Core v1.1 refers the dereferencing input and output definitions to DID Resolution instead ([DID v1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#dfn-did-url-dereferencing)), which now defines no output ([R1](#r1)).

This creates a cross-version compatibility concern that needs to be addressed explicitly.

Existing implementations may rely on features from two sources: the DID Core v1.0 Recommendation, and the DID Resolution [Candidate Recommendation Snapshot of August 6, 2026](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/). The Snapshot published two dereferencing sections, both at risk: the original algorithm, "likely to be heavily modified or removed" ([§5](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing)), and a provisional modular algorithm based on "handling strategies" ([§6](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing-provisional)). Removing the Snapshot's features was therefore anticipated. The DID Core v1.0 contract is the binding one.

| Existing feature | Defined in | Status in the current draft |
|---|---|---|
| `dereference(didUrl, dereferenceOptions)` returning `dereferencingMetadata`, `contentStream`, `contentMetadata` | [DID Core v1.0 §7.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing); [Snapshot §5](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing) | Removed: the algorithm "does not return a result" ([revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history)) |
| `accept` dereferencing option | [DID Core v1.0 §7.2.1](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-options); [Snapshot §5.1](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#did-url-dereferencing-options) | Removed with the options structure; [§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#errors) still refers to it |
| Dereferencing metadata, with the errors `invalidDidUrl` and `notFound` | [DID Core v1.0 §7.2.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing-metadata); [DID Resolution Extensions §6](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#did-dereferencing-metadata) | Removed; replaced by fourteen error names without URLs ([§5.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing-errors)) |
| `verificationRelationship` option | [Snapshot §5.1](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#did-url-dereferencing-options) | Removed; relationship checks remain available through [Controlled Identifiers §3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method) |
| Fragment dereferencing step | [Snapshot §5.4.2](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/#dereferencing-algorithm-fragment) | Removed ([R2](#r2), [Issue #384](https://github.com/w3c/did-resolution/issues/384)) |
| HTTP(S) dereferencing binding, network-based dereferencer conformance class, `application/did-url-dereferencing` | Snapshot | Removed ([revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history)) |
| `serviceType` parameter | Snapshot; still in [§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters) | Defined, but used by no step of [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) ([issue #382](https://github.com/w3c/did-resolution/issues/382)) |
| `relativeRef` parameter | [DID Core v1.0 §3.2.1](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-parameters) | Optional, as it already was: "Support for all DID Parameters is OPTIONAL" in both documents; the [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) treats it as a strategy-independent parameter that implementers "can choose not to support" |

Projects that already implement the older approach cannot necessarily migrate without changing their consumers.

This directly affects universal resolution infrastructure and applications that use DID URLs as cryptographic key references.

The standard needs a migration and compatibility model rather than expecting existing implementations to independently invent one.

<a id="r9"></a>
### R9. Path matching and normalization ambiguity

**High — inconsistent routing and resource isolation**

The draft selects the object "whose path property has the longest complete match from the beginning of the path part of the DID URL" ([§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm)).

However, literal character-prefix matching does not always correspond to logical path namespace containment.

Consider these two routes:

```text
/public
/
```

#### Path-matching comparison

<!-- figure: pathmatch -->
| Requested path | Literal prefix matching | Segment-boundary matching |
|---|---|---|
| `/public` | `/public` — Public handler selected | `/public` — Public handler selected |
| `/public/report.pdf` | `/public` — Public handler selected | `/public` — Public handler selected |
| `/publicity/report.pdf` | `/public` — Public handler selected | `/` — Root handler selected |
| `/public-backup` | `/public` — Public handler selected | `/` — Root handler selected |

*These are two different routing semantics. The current draft uses character-prefix matching; segment-boundary matching is a proposed alternative. All selectable cases from the original interactive comparison are shown.*

Literal prefix matching can be useful, especially for matching filenames and extensions. However, namespace routing and resource-name matching are distinct use cases.

There is an additional problem in the default handler's path containment check: it tests "whether the leftmost characters of the normalizedResourcePath match the path part of the serviceEndpoint" ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)). An endpoint path `/didimages` therefore accepts the resource path `/didimages-evil/x`.

For namespace isolation, `/public` must not automatically be considered the parent namespace of `/publicity`.

The draft's dot-segment normalization is normative, but its percent-decoding guidance is not. The "after full percent-decoding" advice sits in a Note to [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler), and Notes are non-normative ([§1.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#conformance)); the path-traversal section [§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal) is marked non-normative as well. A robust containment policy also needs consistent treatment of URI delimiters, path segments and downstream server normalization. [R14](#r14) shows the consequence.

The `service` parameter has a similar gap. [§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm) compares its value with the fragment of each service `id` and requires the two to match "exactly", without saying whether either is percent-decoded or normalized first. `?service=fil%65s` matches a service `#files` in one implementation and not in another; [§3.2.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#percent-encoding-normalization), which suggests normalization, is non-normative.

The Working Group's [PR #344](https://github.com/w3c/did-resolution/pull/344) discussion also shows disagreement over whether to use standard RFC 3986 relative reference processing or a restricted construction algorithm designed specifically for DID resources.

One concern is excessive URL rewriting ([Joe Andrieu, July 26](https://github.com/w3c/did-resolution/pull/344#discussion_r3652882761)); the other is the risk of requiring implementations to write their own URL-processing logic when they "will almost certainly use URL handling libraries" ([Stephen Curran, July 6](https://github.com/w3c/did-resolution/pull/344#discussion_r3531104760)). Markus Sabadello noted that string-append "would still allow an attacker to construct URLs not intended by the DID controller" ([October 2](https://github.com/w3c/did-resolution/pull/344#discussion_r4167118542)). The merged text uses both: plain appending for the path, and RFC 3986 reference resolution for `relativeRef` ([§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal)).

<a id="r10"></a>
### R10. Resolver trust and metadata manipulation

**Moderate–high — trust boundary ambiguity**

The new architecture requires that DID URL Users be able to set the resolvers they trust for each DID method ([§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing)). This is a positive change.

However, the result can contain several categories of information with different trust properties.

| Information | Trust characteristics |
|---|---|
| DID document | Authoritative when correctly validated according to its DID method |
| DID document metadata | Method-dependent information about document state |
| DID resolution metadata | Information about the resolution operation, potentially supplied by the resolver |
| Retrieved resource | Requires its own authenticity and integrity assessment |
| Handler result | Depends on handler implementation and validation |

The metadata-based handler selection step ([Metadata Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#metadata-step)) is particularly sensitive.

If a resolver can influence which handler is selected through metadata, then it might influence resource processing beyond simply providing identity information.

The incremental risk today is limited. An application already trusts its configured resolver for the DID document itself, including its keys, which a malicious resolver could replace outright. No handling strategy defined by metadata is registered yet. The rating reflects that; the principle matters as soon as such strategies appear.

The architectural rule should be:

**Trust must not propagate automatically from resolution to metadata, resource retrieval, handler execution and authorization.**

A trusted resolver is not necessarily an authorized decision-maker for every operation associated with a DID.

<a id="r11"></a>
### R11. Increased client-side implementation complexity

**High — adoption and maintainability**

The previous model allowed many clients to delegate dereferencing to a reusable service.

The new design distributes responsibilities across DID-enabled applications, including URL parsing, parameter policies, resolver selection, extension discovery, handler selection, resource fetching, fragment processing and security controls.

A browser, wallet, VC verifier and AI agent may all implement these responsibilities differently.

That creates a risk that only large identity ecosystems will implement the complete architecture, while smaller applications implement incompatible subsets.

The modularity is beneficial at the library level. It becomes a problem if every application developer must implement it independently.

A shared, portable dereferencing SDK could significantly reduce this risk.

<a id="r12"></a>
### R12. Cyclic dereferencing and resource exhaustion

**Moderate–high — availability**

The current specification already recognizes cycles as a security concern, and suggests that developers "might wish to limit recursion depth or breadth" ([§10.6](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#security-cycles-dereferencing), guidance without normative requirements).

For example:

<!-- figure: cycle -->
```mermaid
flowchart LR
    A["did:example:A"] --> B["did:example:B"]
    B --> C["did:example:C"]
    C -->|"Recursive cycle"| A
    linkStyle 2 stroke:#b33b3b,stroke-width:2px
```

But simple cycle detection is not sufficient.

An attacker can create a large graph of distinct references without repeating any identifier, causing excessive network traffic, CPU consumption, memory allocation and resolution costs. A single retrieval can be costly too: the concern that an HTTPS GET in the algorithm "can lead to DoS attacks ("fetch this 100 GB file")" was raised in the [PR #344 discussion](https://github.com/w3c/did-resolution/pull/344#issuecomment-5084517972), and the draft sets no size or time limit.

A cycle can be built from Default Service Handler endpoints alone. The handler dereferences the resource URL "according to its scheme" ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)), so an endpoint that is itself a DID URL is dereferenced again, a case the draft's own note anticipates ([§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal)). Custom handlers add further paths to recursion. The draft requires no bound on any of them.

This becomes more relevant when dereferencing involves blockchains, external storage, cryptographic verification and multiple fallback endpoints.

The operation needs a shared execution budget spanning every resolver and handler involved. The draft has no such concept.

<a id="r13"></a>
### R13. Privacy and correlation

**Moderate–high — privacy**

DID URL paths and parameters may contain information more sensitive than the DID itself.

For example:

```text
did:example:alice/medical/records
did:example:bob/delegations/payment
did:example:company/contracts/acquisition
```

A remote dereferencing gateway may learn not only which identity is being accessed, but which resource the requester is interested in.

The new architecture can improve privacy by sending only the DID and necessary resolution options to the resolver, leaving resource selection local.

Nevertheless, resource hosts, custom handlers, proxies and telemetry systems may still collect and correlate those requests.

The DID controller is a further observer. By giving each recipient a DID URL with a different path, or simply by watching requests to its own endpoints, it learns who dereferenced which resource and when. Dereferencing a DID URL can work as a read receipt or tracking beacon chosen by the DID controller.

The draft recognizes profiling by resolution and dereferencing services, and discusses trusted services, Oblivious HTTP, trusted proxies and trusted caches as mitigations ([§11.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#profiling-requesters)). It does not address observation by the hosts of service endpoints, which the DID controller chooses.

<a id="r14"></a>
### R14. Divergent URL parsing and escapes from the service endpoint

**Critical — resource isolation; reproduced against the normative text**

The [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) builds the request URL from input that may come from a party the application does not trust ([§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal)). Its normative containment check removes dot segments as defined in [RFC 3986, Section 5.2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.4), compares the leftmost characters of the result with the endpoint path, and repeats the same path check after any strategy-independent parameter such as `relativeRef` has been applied. Followed literally, that text lets three kinds of input reach a resource outside the service endpoint:

1. **Percent-encoded dot segments.** For [RFC 3986, Section 5.2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.4), `%2E%2E` is not a dot segment, so `/files/%2E%2E/secret.json` passes the check unchanged. The URL parsers used by browsers, Node.js and edge runtimes follow the [WHATWG URL Standard](https://url.spec.whatwg.org/#double-dot-path-segment), which treats `%2e%2e` as `..` when the resource URL is parsed, so the request goes to `/secret.json`. The decoding advice that would prevent this is non-normative ([R9](#r9)).
2. **A `relativeRef` that changes the host.** `relativeRef=//evil.example/files/x` is a valid relative reference ([RFC 3986, Section 4.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-4.2)). Resolved against `https://storage.example/files/…` it becomes `https://evil.example/files/x`, whose path still passes the path check. The [PR #344 discussion](https://github.com/w3c/did-resolution/pull/344#discussion_r3775994017) assumed that RFC 3986 processing at least guarantees the authority part; a network-path reference replaces the authority too ([RFC 3986, Section 5.2.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.2)). An absolute URI such as `https://evil.example/` is not "a relative URI reference according to RFC3986 Section 4.2" ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters)), so it is not a valid `relativeRef` value; but the draft does not say what a client does with an invalid value, and resolving it as a reference would replace the scheme as well as the authority. [§10.7](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#path-traversal) discusses path traversal only.
3. **A character prefix instead of a path segment.** With the endpoint `https://storage.example/didimages`, the resource path `/didimages-evil/x` passes the "leftmost characters" test ([R9](#r9)).

**Evidence.** These cases were reproduced with [`GoPlausible/did-url-dereferencer`](README.md), [GoPlausible](https://goplausible.com)'s TypeScript implementation of [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing), written for this assessment and for [ThisDID](https://thisdid.com/) ([cloud-did-resolver](https://github.com/decentralized-identity/cloud-did-resolver)). It has a switch that runs the exact normative text. Against mock endpoints, the exact text requested `https://storage.example/secret.json`, `https://evil.example/files/x` and `https://storage.example/didimages-evil/x` respectively. With three additional checks, all three end with the specification's own `DEREFERENCING_ERROR_PATH_NORMALIZATION_ERROR` before any request is made:

- path containment at a segment boundary;
- the check repeated after full percent-decoding, and on the URL the runtime will actually send;
- scheme and authority preserved when `relativeRef` is applied.

**Consequence.** The application presents content from outside the endpoint the DID controller declared, or from a host the attacker chose, as the resource the DID URL identifies. The attacker only has to supply the DID URL; control of the DID document is not needed. This is the harm of [R6](#r6) with a lower bar.

The draft test suite expects the percent-encoded case to be rejected, which the normative text does not require; as noted in [R4](#r4), that vector currently never reaches the check.

<a id="r15"></a>
### R15. URL joining and resolver-dependent service endpoints

**High — interoperability; observed on a live resolver**

The [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) says: "Append the pathExtension to the path part of the serviceEndpoint". This is plain concatenation, and the separator depends on how the DID document happens to be written:

- With a service `path` ending in `/`, the pathExtension has no leading slash (the draft's own example gives `image.png`). An endpoint path without a trailing slash then joins without a separator: `/files` + `a.pdf` gives `/filesa.pdf`.
- With a service `path` such as `/image` and an endpoint `…/image/`, the pathExtension keeps its slash and the result contains `//`: `…/image//x.json`.

The problem can be seen with a real resolver. The official resolution test suite lists one did:webvh DID as valid ([did-methods/webvh.json](https://github.com/w3c/did-resolution-test-suite/blob/main/did-methods/webvh.json)). It was requested through [ThisDID](https://thisdid.com/) ([cloud-did-resolver](https://github.com/decentralized-identity/cloud-did-resolver)) on December 9, 2026.

ThisDID's own did:webvh driver rejects this DID, as the did:webvh specification requires. The DID's only log entry declares the method version `did:webvh:0.5` and the witness parameter `{"witnesses": [], "threshold": 0}`:

- **Version 0.5** says "witness MUST have at least 1 entry and MUST NOT be set to an empty list []" ([did:webvh v0.5, parameters](https://identity.foundation/didwebvh/v0.5/#didwebvh-did-method-parameters)).
- **Version 1.0** says that a witness parameter whose threshold is below 1 "MUST be rejected; resolvers MUST NOT silently coerce a malformed witness to “no witnesses”" ([did:webvh v1.0, the witness parameter](https://identity.foundation/didwebvh/v1.0/#the-witness-parameter)).

The upstream reference library does not apply this rule. At its latest commit, of December 8, 2026, it validates a witness parameter only when the witness list is not empty, so it treats this one as "no witnesses" ([didwebvh-ts at fd5a10b](https://github.com/decentralized-identity/didwebvh-ts/blob/fd5a10b0c656347de95c9e44a05920e50fc27870/src/core/witness-requirements.ts)). The public universal resolvers that answered this DID accept it too. On this point ThisDID's driver is more conformant to the specification than the reference library. The correction will be proposed to the did:webvh authors and contributed to the upstream library, and the test suite will be asked for a conformant DID.

ThisDID therefore answered from the public universal resolver it falls back to. That resolver returned the implicit `#files` service with an endpoint ending in `…/raw`, without a trailing slash. Applying [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) to that endpoint, a DID URL with the path `/did.jsonl` and `?service=files` gives the pathExtension `did.jsonl` and the request URL `…/rawdid.jsonl`. The [did:webvh specification](https://identity.foundation/didwebvh/v1.0/#did-url-path-resolution)'s own example writes the implicit endpoint with a trailing slash (`https://example.com/`), as does the [DIF reference library](https://github.com/decentralized-identity/didwebvh-ts/blob/1d2da27a9e4aceb7dcf76f0ff6d4bc9bc2c42a9a/src/did-document.ts).

Two public universal resolvers were observed answering this DID, and neither gives the endpoint a trailing slash. A resolver that follows the specification's example or the library would return the endpoint with the slash, and the same DID URL would then dereference to a different URL. Which one an application gets depends on the resolver it trusts, and the draft requires applications to let users choose their resolvers ([§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing)).

---

<a id="s8"></a>
## 8. Proposed remedies for the specification

Abandoning the modular architecture or returning completely to the previous design is not recommended.

Instead, the proposal is to strengthen its normative core while retaining its application-driven extensibility.

<a id="remedy-1"></a>
### Remedy 1 — Separate dereferencing from application execution

This is the single most important architectural change proposed to the Working Group. It addresses [R1](#r1), [R2](#r2) and [R4](#r4).

The current model effectively combines several operations:

#### Current conceptual architecture

<!-- figure: currentarch -->
```mermaid
flowchart TD
    A["Resolve DID"] --> B["Determine strategy"]
    B --> C["Invoke handler and use result<br/>Resource retrieval and application behavior<br/>have an insufficiently defined boundary"]
    classDef risk fill:#fff2d8,stroke:#bc7816,color:#573607
    class C risk
```

The following separation is proposed instead:

#### Proposed architecture

<!-- figure: proposedarch -->
```mermaid
flowchart TD
    A["1. Resolve<br/>Obtain the authoritative DID document"] --> B["2. Select<br/>Identify the resource handling strategy"]
    B --> C["3. Retrieve<br/>Obtain the primary resource"]
    C --> D["4. Validate<br/>Apply required resource integrity and provenance checks"]
    D --> E["5. Dereference fragment<br/>Identify the secondary resource when applicable"]
    E --> F["6. Produce outcome<br/>Expose a standardized semantic result"]
    F --> G["End of standardized dereferencing"]
    G --> H["Application-specific processing<br/>Rendering, VC verification, authentication,<br/>messaging, authorized actions"]
    classDef boundary fill:#e6f4ef,stroke:#25876c,color:#164c3e
    class G boundary
```

Validation comes before fragment dereferencing because integrity protection, such as a digest, covers the whole retrieved representation, not the fragment extracted from it.

Integrity verification can be strategy-specific and need not be mandatory for every ordinary resource. What should be mandatory is enforcing whatever verification policy applies to the selected strategy and context.

The crucial distinction is that the dereferencing operation should have an observable completion point before arbitrary application behavior begins.

This is compatible with the proposal that handlers are defined by the DID-enabled application ([PR #417](https://github.com/w3c/did-resolution/pull/417), open). The specification can define the outcome of its own two strategies (Default Service Handler and Return DID Document) and of the fragment step, and a common envelope for every other handler, while leaving the content a custom handler produces to that handler's specification.

<a id="remedy-2"></a>
### Remedy 2 — Define a minimum interoperable outcome model

There is no need to require every implementation to expose exactly the same TypeScript, Java, Rust or HTTP API.

Instead, W3C could define an abstract semantic outcome that all conforming implementations can expose or demonstrate.

For example:

```typescript
type ResourceVerification =
  | "not-required"
  | "not-performed"
  | "verified"
  | "failed";

interface DereferencedResource {
  resourceId: string;          // the resource the DID URL identifies, fragment included
  primaryResourceId: string;   // the same without the fragment
  mediaType?: string;
  content: unknown;
  sourceUri?: string;          // the URL actually retrieved, if any
}

type DereferencingOutcome =
  | {
      status: "success";
      didUrl: string;
      strategy: string;
      resource: DereferencedResource;
      integrity: ResourceVerification;
      warnings: ProblemDetails[];
    }
  | {
      // DID Resolution §5.5: the DID document is returned together with the
      // errors raised while determining the strategy. It is not the requested resource.
      status: "fallback";
      didUrl: string;
      didDocument: DIDDocument;
      errors: ProblemDetails[];
    }
  | {
      status: "failure";
      didUrl: string;
      stage:
        | "parsing"
        | "resolution"
        | "selection"
        | "invocation"
        | "retrieval"
        | "validation"
        | "fragment";
      error: ProblemDetails;
    };
```

The above is a proposed model, not an existing W3C interface.

Its advantages are that successful retrieval cannot be confused with successful integrity verification, and a DID document returned after an error cannot accidentally be interpreted as the requested resource. The `fallback` case keeps the semantics of [§5.5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#return-did-document-dereferencing-algorithm) and only makes them visible; turning that case into a failure would be a change to the specification's semantics and would have to be proposed as such.

`ProblemDetails` presupposes that every dereferencing error has a URL to use as its `type` ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html); [issue #405](https://github.com/w3c/did-resolution/issues/405)). Assigning those URLs is a prerequisite of this remedy.

The model also allows existing dereferencing implementations to provide backward-compatible interfaces through adapters ([R8](#r8)).

<a id="remedy-3"></a>
### Remedy 3 — Establish deterministic fragment semantics

The specification should require fragment processing according to the media type of the retrieved primary resource, consistent with [RFC 3986, Section 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5). That requires the handler to record the media type of what it retrieved; the [Default Service Handler](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) currently says nothing about the `Accept` header it sends or how it determines the media type of the response.

For DID documents, the semantics already exist: [DID v1.1, Appendix E.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#application-did) points fragment identifiers to [Controlled Identifiers v1.0, Section 3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution). The dereferencing algorithm needs only to reference them and state the result, which is what [Issue #384](https://github.com/w3c/did-resolution/issues/384) asks for. Relative identifiers are resolved as defined in [DID v1.1, Section 3.2.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#relative-did-urls).

| Request | Semantic outcome |
|---|---|
| `did:example:alice` | DID document |
| `did:example:alice#key-1` | Identified verification method |
| `did:example:alice#service-1` | Identified service object |
| `did:example:alice#missing` | A defined not-found error (none exists for dereferencing today) |
| Two maps with the same `id` | A defined error ([Controlled Identifiers §3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution) says the behavior "is not defined") |
| DID URL pointing to an HTML resource with a fragment | Secondary resource or view defined by HTML semantics |
| Fragment whose media type has no supported interpretation | Explicit unsupported or undefined fragment outcome |

A browser should remain free to display the whole DID document and highlight the identified key.

However, that is a presentation decision. The semantic result remains the verification method identified by the DID URL.

This would directly address [Issue #384](https://github.com/w3c/did-resolution/issues/384), remove the stale claim of [§1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#implementer-overview), and improve compatibility with Controlled Identifiers and VC verification infrastructure.

<a id="remedy-4"></a>
### Remedy 4 — Introduce a handler capability and extension model

Handlers should have stable, namespaced identifiers and machine-readable capability definitions. This addresses [R3](#r3).

This could build upon existing DID extension registries rather than establishing an entirely separate governance system, for example as a "handling strategies" section in [DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/). Today an application has no registry from which to learn which types, properties, parameters or metadata properties define a handling strategy.

A possible handler descriptor:

```json
{
  "id": "https://example.org/handlers/verified-resource/v1",
  "version": "1.0",
  "supportedSchemes": [
    "https",
    "did"
  ],
  "supportedParameters": [
    "versionId"
  ],
  "integrity": "required",
  "sideEffects": "read-only",
  "fallbackAllowed": false
}
```

The descriptor would express standardized capability semantics, not authorize execution or automatic code installation.

Applications should distinguish between:

| Condition | Required proposed behavior |
|---|---|
| Supported handler | Execute under local security policy |
| Known but unavailable handler | Return handler-not-found |
| Unknown mandatory extension | Return unsupported-extension |
| Unknown optional extension | Ignore with appropriate warning |
| Integrity-required handler unavailable | Never downgrade to unverified retrieval |
| Unknown executable handler reference | Do not load or execute automatically |

A must-understand or critical-extension mechanism would address one of the most serious fragmentation risks. Marking an extension as mandatory is a change to the DID document data model and its extension registries, not only to DID Resolution, so it is better suited to a separate extension specification. Until one exists, an application can at least report a warning naming the service types it did not recognize when the [Services Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#services-step) falls back to the Default Service Handler; refusing the fallback would not conform to the current text.

<a id="remedy-5"></a>
### Remedy 5 — Define minimum conformance profiles

Profiles are proposed rather than requiring every application to support every conceivable extension. This addresses [R4](#r4) and [R11](#r11).

<!-- figure: profiles -->
| Profile | Scope |
|---|---|
| 1. Core dereferencing profile | DID document retrieval, fragment identification, deterministic failures and safe parsing. |
| 2. Service retrieval profile | Default service handling, endpoint construction, PathHandler routing and safe retrieval. |
| 3. Verifiable resource profile | Cryptographic resource integrity, provenance and version binding. |
| 4. Extended protocol profiles | DIDComm, blockchain resources, decentralized storage and method-specific handlers. |

The core profile depends on [Remedy 3](#remedy-3): without a defined fragment step there is nothing deterministic to test for key retrieval.

An implementation could publish its capabilities in a predictable way:

```json
{
  "dereferencingProfiles": [
    "core-v1",
    "service-v1",
    "verified-resource-v1"
  ],
  "supportedExtensions": [],
  "supportedSchemes": [
    "did",
    "https"
  ]
}
```

These profile names are illustrative.

This would allow a lightweight wallet to support core cryptographic key retrieval without having to implement IPFS, blockchain resource retrieval or every other protocol.

W3C could then establish interoperability requirements for individual profiles.

<a id="remedy-6"></a>
### Remedy 6 — Make parameter promotion policy-driven

The new draft correctly recognizes that the application understands its own business context better than the resolver does ([§5.1.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#prepare-for-resolution)). This addresses [R5](#r5).

That approach should be preserved and strengthened, starting with the language the group already resolved to add: implementers "SHOULD NOT promote parameters without explicit choice" ([July 2 minutes, second resolution](https://www.w3.org/2026/07/02-did-minutes.html#db33)). A safe default for libraries follows from it: promote nothing unless the application has chosen to, and report which resolution options came from the DID URL.

#### Proposed resolution parameter policy

The following comparison shows all four contexts in which a DID URL could be used.

<!-- figure: parameterpolicy -->
| Context | Resolution version | URL-supplied version parameters | Verification relationship |
|---|---|---|---|
| Real-time authentication | Current authoritative version | Do not promote automatically | `authentication` |
| Historical signature verification | Verifier-authorized historical version | Validate against trusted evidence | Determined by proof purpose |
| Historical resource retrieval | Requested version, if supported | Permit according to policy | Not necessarily applicable |
| General DID document browsing | Current or explicitly requested | Permit according to policy | Not necessarily applicable |

**On conflicting requirements (all contexts):** Reject or explicitly resolve conflict.

*Illustrative security profile, not a current normative W3C policy. All selectable cases from the original interactive policy example are shown.*

The specification should provide normative guidance for parameter provenance, conflict handling and security-sensitive options. Defining the contexts themselves belongs to applications; what the specification can constrain is the use of parameters from untrusted sources.

It should also point key retrieval to [Controlled Identifiers v1.0, Section 3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method), whose identifier checks already reject a verification method URL that carries version parameters ([R5](#r5)).

A DID URL supplied by a third party must not automatically override an application's trusted security policy.

<a id="remedy-7"></a>
### Remedy 7 — Strengthen URL construction and network security

The default service handler should define a strict resource namespace containment contract. This addresses [R6](#r6), [R7](#r7), [R9](#r9), [R12](#r12), [R14](#r14) and [R15](#r15).

The recommended requirements are:

- Use a consistent URI parser and canonicalization policy. Decode percent-encoded unreserved characters before removing dot segments, and repeat the containment check after full percent-decoding and on the URL as the runtime will serialize and send it ([R14](#r14)).
- Explicitly distinguish literal-prefix, segment-prefix and exact-resource matching.
- Check parsed path boundaries rather than only string prefixes.
- Define how the pathExtension is joined to the endpoint path, independently of trailing slashes ([R15](#r15)).
- Preserve the endpoint's scheme and authority when `relativeRef` or any other parameter modifies the resource URL, unless an explicitly authorized strategy permits changing them ([R14](#r14)).
- Re-check scheme and destination on every redirect. Path containment applies to the URL built from DID URL input; applying it to every redirect target would break legitimate redirects.
- Specify the comparison of the `service` value with service identifiers, including percent-encoding normalization ([R9](#r9)).
- Validate every endpoint of an array before retrieving from any of them, or define the order in which they are tried, so that the outcome does not depend on a random start ([R6](#r6)); and treat a map `serviceEndpoint` as a failed attempt rather than leaving it undefined ([R3](#r3)).
- Define the `Accept` header the handler sends and how the media type of the response is determined ([Remedy 3](#remedy-3)).
- Enforce permitted schemes and destination policies.
- Prevent forwarding credentials across unauthorized origins.
- Reject unsafe private-network destinations in public dereferencing gateways.
- Apply response size, timeout and recursion budgets.

For Node.js or edge-based implementations of DID resolution and dereferencing services, these controls should be implemented centrally, not duplicated independently inside every custom handler.

<a id="remedy-8"></a>
### Remedy 8 — Establish a read-only default and separate action authorization

The default dereferencing profile should be retrieval-oriented. This addresses [R7](#r7) and [R10](#r10).

Custom handlers must operate within an explicitly granted capability set.

For example:

```typescript
interface HandlerPermissions {
  networkOrigins: string[];
  allowedSchemes: string[];

  readResources: boolean;
  writeResources: boolean;

  accessLocalFiles: boolean;
  accessWallet: boolean;

  signMessages: boolean;
  submitTransactions: boolean;
}
```

The default profile should grant only the capabilities needed for resource retrieval.

No DID document or URL parameter should be able to elevate those permissions.

Enforcing such permissions requires runtime isolation, such as a sandbox or a separate process; a handler loaded into the same process can bypass them. What the specification can require is the principle: a DID document describes, it never authorizes. A library can make the safe path the default by giving handlers a retrieval function that already applies the policy of [Remedy 7](#remedy-7).

This would provide a clear architectural boundary for agentic systems:

<!-- figure: actionflow -->
```mermaid
flowchart TD
    A["DID discovery"] --> B["Resource dereferencing"]
    B --> C["Resource verification"]
    C --> D["Capability evaluation"]
    D --> E["Explicit authorization"]
    E --> F["Action execution"]
    classDef boundary fill:#e6f4ef,stroke:#25876c,color:#164c3e
    class E boundary
```

For post-quantum identity systems and delegated signing architectures, the last two stages could implement either human confirmation or previously granted quota-based permissions.

The dereferencing operation would locate and validate the delegation, while a separate policy engine would enforce it.

<a id="remedy-9"></a>
### Remedy 9 — Treat resource integrity as a first-class capability

Not all DID resources require integrity proofs, but verifiable resources should have standardized ways of expressing and checking them. This addresses [R6](#r6).

Existing work should be the starting point:

- the `hl` parameter, which today covers only the DID document ([DID Core v1.0](https://www.w3.org/TR/2022/REC-did-core-20220719/#did-parameters); [DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#hl-param));
- the registered `linkedResource` property, whose example carries a `proof` value ([DID Extensions Properties](https://www.w3.org/TR/2025/NOTE-did-extensions-properties-20251211/#linkedresource));
- the registered `resource` parameter ([DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/#resource)).

An illustrative resource definition could contain:

```json
{
  "id": "#delegation",
  "type": [
    "PathHandler",
    "VerifiedResource"
  ],
  "path": "/delegations/agent-1.json",
  "resourceVersion": "4",
  "mediaType": "application/json",
  "integrity": {
    "algorithm": "sha-384",
    "digest": "EXPECTED_DIGEST"
  },
  "serviceEndpoint": [
    "https://storage-a.example/delegation.json",
    "https://storage-b.example/delegation.json"
  ]
}
```

The `type`, `resourceVersion`, `mediaType` and `integrity` fields would need to be defined through a suitable extension specification. The endpoints use the existing `serviceEndpoint` property: since `path` matches the whole DID URL path, the pathExtension is empty and each endpoint is the resource itself.

The handler could retrieve the resource from any listed endpoint, but would only report successful verified retrieval when the expected digest matches.

For a PQ-resistant deployment, the permitted digest, signature and canonicalization algorithms should be determined by the applicable resource security profile.

This preserves the advantages of decentralized endpoint failover without treating availability as authenticity.

<a id="remedy-10"></a>
### Remedy 10 — Privacy-preserving retrieval

This addresses [R13](#r13).

- Retrieve resources from service endpoints only on the user's intent, or under a policy the user has set, not automatically while rendering or validating.
- Route retrieval through trusted proxies, trusted caches or Oblivious HTTP, which the draft already recommends for resolution requests ([§11.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#profiling-requesters)), and extend that advice to resource hosts.
- State in the privacy considerations that the host of a service endpoint, chosen by the DID controller, can observe and correlate dereferencing.

<a id="remedy-11"></a>
### Remedy 11 — Close the remaining specification gaps

These are smaller, well-bounded changes:

- **Align the two Candidate Recommendations** on whether dereferencing returns a resource ([R1](#r1)): either [DID v1.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#dfn-did-url-dereferencing) stops referring to inputs and outputs "defined in [DID-RESOLUTION]", or DID Resolution defines them ([Remedy 2](#remedy-2)).
- **Define deactivated DIDs** during dereferencing ([R1](#r1); related resolution issues [#353](https://github.com/w3c/did-resolution/issues/353) and [#397](https://github.com/w3c/did-resolution/issues/397)).
- **Assign URLs** to the dereferencing errors ([issue #405](https://github.com/w3c/did-resolution/issues/405)).
- **Implicit services:** DID method specifications that define implicit services should define their endpoints exactly, including trailing slashes, and resolution test suites should check them ([R15](#r15)).
- **`serviceType`:** define it in the algorithm or remove it from [§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters) ([issue #382](https://github.com/w3c/did-resolution/issues/382)); state how duplicate parameters other than `service` are handled, which [§3.2.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#duplicate-parameter-handling) leaves unspecified.
- **Editorial pass:** remove the stale statements listed in [R4](#r4).

---

<a id="s9"></a>
## 9. Remedies for the DID Resolution Test Suite

The test suite should become the mechanism for demonstrating that the architectural remedies actually work.

The proposed dereferencing test suite should be restructured into six groups.

| Test group | Required coverage |
|---|---|
| Parsing and resolution | Syntax, normalization, option promotion, resolution failures |
| Strategy determination | All seven steps, precedence and conflicts |
| Resource retrieval | URI construction, paths, endpoints, failover and redirects |
| Resource identification | Media types, fragments, embedded and external verification methods |
| Security | Downgrades, trust policy, SSRF, version manipulation, recursion and integrity |
| Compatibility | Legacy interface adapters and existing DID URL behavior |

Before new vectors are added, the existing 25 should be brought up to date with the current text ([R4](#r4)): the `service` values written with `#`, the misspelled error name, and the section numbers.

<a id="s9-1"></a>
### 9.1 Proposed additional test vectors

The following 30 cases are a starting point for expanding the existing proof of concept. The last column says whether each can be tested against the current draft, or what it depends on.

| # | Proposed test | Expected semantic outcome | Testable against the current draft |
|---:|---|---|---|
| <a id="v1"></a>1 | Bare DID | DID document | Yes ([Default DID Document Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-did-document-step)) |
| <a id="v2"></a>2 | Valid verification method fragment | Exact verification method | After [Remedy 3](#remedy-3) |
| <a id="v3"></a>3 | Missing fragment | Defined not-found error | After [Remedy 3](#remedy-3), with a new error |
| <a id="v4"></a>4 | Duplicate verification method identifiers | Ambiguity or invalid document | Needs a spec change ([Remedy 3](#remedy-3)) |
| <a id="v5"></a>5 | Incorrect verification relationship in security profile | Authorization failure | Not in the dereferencing algorithm; defined by [Controlled Identifiers §3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method) |
| <a id="v6"></a>6 | Relative verification method ID | Correct absolute identifier matching | After [Remedy 3](#remedy-3) |
| <a id="v7"></a>7 | Unknown mandatory handler | Explicit unsupported-extension | After [Remedy 4](#remedy-4) |
| <a id="v8"></a>8 | Known strategy without installed handler | Handler-not-found | Yes ([§5.1.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#invoke-the-handler)) |
| <a id="v9"></a>9 | Integrity-required handler unrecognized | No insecure fallback | After [Remedy 4](#remedy-4); the current draft requires the fallback ([R3](#r3)) |
| <a id="v10"></a>10 | Multiple applicable service strategies | Deterministic conflict error | Needs a spec change ([R3](#r3)) |
| <a id="v11"></a>11 | Multiple matching path handlers | Deterministic conflict error | Yes ([§5.4](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#pathHandler-path-matching-algorithm)) |
| <a id="v12"></a>12 | Conflicting document-property strategies | Conflict error | Yes ([Document Properties Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#document-properties-step)), with test strategies |
| <a id="v13"></a>13 | Method-specific strategy | Correct handler | Yes ([Method-Specific Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#method-specific-step)), with a test method |
| <a id="v14"></a>14 | Query-driven strategy | Correct handler | Yes ([Query Parameters Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#query-parameters-step)), with a test parameter |
| <a id="v15"></a>15 | Metadata-driven strategy | Correct handler under trust policy | Selection only ([Metadata Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#metadata-step)); the trust policy is not in the draft |
| <a id="v16"></a>16 | Conflicting metadata strategies | Conflict error | Yes ([Metadata Step](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#metadata-step)) |
| <a id="v17"></a>17 | Service selection overrides path selection | Defined precedence | Yes ([§5.1.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#determine-handling-strategy)) |
| <a id="v18"></a>18 | Path namespace boundary | Correct containment | The draft defines character-prefix results; segment containment needs [Remedy 7](#remedy-7) |
| <a id="v19"></a>19 | Encoded traversal | Rejection | The literal `../` form: yes ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)); encoded forms need [Remedy 7](#remedy-7) ([R14](#r14)) |
| <a id="v20"></a>20 | Conflicting URL normalization | Consistent rejection or interpretation | Needs [Remedy 7](#remedy-7) |
| <a id="v21"></a>21 | Unauthorized endpoint redirect | Rejection | Needs [Remedy 7](#remedy-7); the draft does not mention redirects |
| <a id="v22"></a>22 | Disallowed URI scheme | Policy rejection | Implementation policy; not in the draft |
| <a id="v23"></a>23 | Disallowed network destination | Policy rejection | Implementation policy; not in the draft |
| <a id="v24"></a>24 | First endpoint unavailable | Safe failover | Yes ([§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler)), when every endpoint but one fails, whatever the start |
| <a id="v25"></a>25 | All endpoints unavailable | Explicit retrieval failure | Yes (`DEREFERENCING_ERROR_NO_SERVICE_ENDPOINTS_SUCCEED`) |
| <a id="v26"></a>26 | Mirrored resource integrity mismatch | Reject invalid resource | After [Remedy 9](#remedy-9) |
| <a id="v27"></a>27 | Unauthorized historical version in authentication | Reject or ignore version according to policy | Policy ([Remedy 6](#remedy-6)); [Controlled Identifiers §3.3](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#retrieve-verification-method) already rejects a verification method URL with version parameters |
| <a id="v28"></a>28 | Recursive reference cycle | Bounded termination | Needs a spec change; the draft requires no bound ([R12](#r12)) |
| <a id="v29"></a>29 | Large non-cyclic reference graph | Execution-budget failure | Needs a spec change ([R12](#r12)) |
| <a id="v30"></a>30 | Handler attempts unauthorized action | Capability denial | After [Remedy 8](#remedy-8) |

Cases [1](#v1), [8](#v8), [11](#v11)–[14](#v14), [16](#v16), [17](#v17), [24](#v24) and [25](#v25), the strategy selection of [15](#v15), and the literal form of [19](#v19) can be tested against the current draft. Cases [12](#v12)–[16](#v16) need test strategies defined by the suite, as the draft suite already does for its `DIDCommMessaging` and `LinkedResource` cases.

Security-sensitive tests should use controlled mock endpoints, synthetic DID documents and deterministic network fixtures.

<a id="s9-2"></a>
### 9.2 Test outcomes instead of internal implementation details

The most effective way to test this architecture is to require an interoperable test adapter, without mandating that the application's production API uses the same interface.

<!-- figure: interop -->
```mermaid
flowchart TD
    A["Shared W3C test vectors"] --> B["TypeScript<br/>Independent implementation"]
    A --> C["Rust<br/>Independent implementation"]
    A --> D["Java<br/>Independent implementation"]
    B --> E["Common conformance adapter<br/>Machine-readable semantic outcomes"]
    C --> E
    D --> E
    E --> F["W3C interoperability matrix"]
```

The adapter could normalize implementation-specific outcomes for comparison.

It should be accompanied by publicly available harness code, reproducible CI workflows, versioned test vectors and documentation linking every assertion to its normative specification requirement.

Tests should not arbitrarily accept multiple outcomes unless the specification explicitly allows those outcomes.

That would address the concern raised during the [November 12 meeting](https://www.w3.org/2026/11/12-did-minutes.html#96af) without requiring the Working Group to standardize a particular programming interface.

<a id="s9-3"></a>
### 9.3 Reproducing defects: a switchable literal mode

Reference implementations should be able to run the exact normative text alongside any additional safety checks they apply, with each check switchable. This lets the Working Group:

- reproduce each defect, such as the escapes of [R14](#r14), from the text itself;
- see which check, not the specification, rejected an input, when an error is marked as coming from an additional check;
- test a proposed change to the text by turning the corresponding check into the default.

---

<a id="s10"></a>
## 10. Proposed action plan for implementers and DIF participation

There is an opportunity to contribute something considerably more valuable than another resolver implementation.

A **DID URL Dereferencing Interoperability Profile** is proposed, together with an open TypeScript reference implementation.

| Phase | Deliverable | Target |
|---|---|---|
| 1 | Formal problem statement and documented use cases | W3C issue discussion |
| 2 | Semantic outcome model | Specification proposal |
| 3 | Fragment and verification method semantics | [Issue #384](https://github.com/w3c/did-resolution/issues/384) contribution |
| 4 | Handler capabilities and critical extensions | DID extension proposal |
| <a id="phase-5"></a>5 | Secure TypeScript dereferencing engine | Open reference implementation |
| 6 | Expanded conformance vectors | [Test suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) |
| 7 | Independent implementation collaboration | DIF and other implementers |
| 8 | Reproducible interoperability demonstrations | [W3C implementation report](https://w3c.github.io/did-resolution-test-suite/) |
| 9 | Updated threat-model contributions | [W3C DID Threat Model](https://w3c.github.io/did-threat-model/) |

[Phase 5](#phase-5) has started with [`GoPlausible/did-url-dereferencer`](README.md), [GoPlausible](https://goplausible.com)'s dereferencer, written for [ThisDID](https://thisdid.com/) ([cloud-did-resolver](https://github.com/decentralized-identity/cloud-did-resolver)) and used for the evidence in [R14](#r14). It runs the algorithm of [§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing) with the literal mode of [§9.3](#s9-3), and runs the 25 vectors of the draft suite. All 25 results match the current text. 15 agree with the vectors' expectations. The other 10 are the vectors whose outcome depends on the `service` format used before [PR #410](https://github.com/w3c/did-resolution/pull/410): 9 differ from their expectation and 1 has none ([R4](#r4)). It also runs the vectors of [§9.1](#s9-1) that the current draft can test, and every case of the draft suite ported to the current text with its purpose kept, in [conformance/proposed/](conformance/proposed/README.md).

The most relevant active discussions and repositories are:

| Reference | Contribution opportunity |
|---|---|
| [DID Resolution Issue #384](https://github.com/w3c/did-resolution/issues/384) | Fragment and resource semantics |
| [DID Resolution Issue #405](https://github.com/w3c/did-resolution/issues/405) | URLs for dereferencing errors |
| [DID Resolution PR #417](https://github.com/w3c/did-resolution/pull/417) | Handlers defined by the DID-enabled application |
| [DID Resolution PR #344](https://github.com/w3c/did-resolution/pull/344) | Architectural background |
| [Test Suite PR #20](https://github.com/w3c/did-resolution-test-suite/pull/20) | Outcome model and test vectors |
| [DID Threat Model](https://github.com/w3c/did-threat-model) | Security analysis and mitigations |
| [W3C DID Resolution](https://github.com/w3c/did-resolution) | Normative changes and profiles |

Rather than proposing a competing dereferencing architecture, contributions should focus on completing the interoperability and security contracts of the existing modular architecture.

That is likely to be a more constructive proposal because the Working Group has already invested considerable effort in adopting the handler-based design.

---

<a id="s11"></a>
## 11. Final assessment: should the at-risk feature survive?

### Assessment of the new design

*Qualitative engineering assessment, expressed on a 10-point scale. These are not measured benchmarks or official W3C ratings.*

<!-- figure: scores -->
| Criterion | Assessment / 10 |
|---|---:|
| Architectural potential | 9 |
| Extensibility | 9 |
| Separation of resolver responsibilities | 9 |
| Current semantic precision | 5 |
| Backward compatibility | 4 |
| Current security contract | 5 |
| Conformance test maturity | 3 |
| Demonstrated interoperability | 3 |
| Potential after proposed remedies | 9 |

**The modular design should be preserved, but standardizing it unchanged is not recommended.**

The three non-negotiable improvements identified in this assessment are:

1. **Standardize what dereferencing accomplishes**, independently of how an application presents or uses its result.
2. **Establish mandatory security and interoperability contracts** for handler selection, URL construction, fragment processing, extension semantics and failure behavior.
3. **Demonstrate those contracts through independent implementations and reproducible conformance tests.**

If the Working Group cannot reach consensus on the complete architecture, a reasonable compromise would be to standardize a minimal dereferencing core now and move advanced handler strategies into a separate extension specification.

Removing the entire dereferencing feature would solve the immediate standardization scheduling problem, but it would leave the decentralized identity ecosystem without a sufficiently unified modern resource-access mechanism.

The objective should be to preserve both properties:

- **Decentralized extensibility in how resources are retrieved.**
- **Universal interoperability in what those resources mean.**

The current draft is strong on the former and insufficiently precise on the latter.

<a id="research-limitations"></a>
**Research limitations:** The historical reasons for the at-risk designation are supported by official Working Group minutes and the public repositories. The technical risk register, proposed conformance profiles, interfaces and remedies are independent architectural analysis, checked against the text of the current draft. The URL-construction escapes of [R14](#r14) were reproduced against mock endpoints with the literal mode of [`GoPlausible/did-url-dereferencer`](README.md) ([Phase 5](#phase-5)), and the joining defect of [R15](#r15) follows from the text of [§5.3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#default-service-handler) applied to an endpoint observed in live resolver responses. No deployed resolver or application was attacked, the participating implementations have not been audited, and it has not been established that the other hypothetical vulnerabilities are exploitable in any particular deployed resolver.

---

<a id="references"></a>
### Primary references

- W3C, [DID Resolution v1.0 — Candidate Recommendation Draft, November 30, 2026](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/), including [DID URL dereferencing](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing), [security considerations](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#security-considerations), [privacy considerations](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#privacy-considerations) and the [revision history](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#revision-history).
- W3C, [DID Resolution — Editor's Draft](https://w3c.github.io/did-resolution/) (no changes after the Candidate Recommendation Draft as of December 9, 2026).
- W3C, [DID Resolution — Candidate Recommendation Snapshot, August 6, 2026](https://www.w3.org/TR/2026/CR-did-resolution-1.0-20260806/).
- W3C, [Process Document, Section 6.3.7](https://www.w3.org/policies/process/20250818/#transition-cr) and [Section 6.3.8.1](https://www.w3.org/policies/process/20250818/#publishing-crrs).
- W3C, DID Working Group meeting minutes: [July 1, 2026](https://www.w3.org/2026/07/01-did-minutes.html), [July 2, 2026](https://www.w3.org/2026/07/02-did-minutes.html), [November 12, 2026](https://www.w3.org/2026/11/12-did-minutes.html).
- W3C, DID Resolution: [Pull Request #344](https://github.com/w3c/did-resolution/pull/344), [Pull Request #395](https://github.com/w3c/did-resolution/pull/395), [Pull Request #410](https://github.com/w3c/did-resolution/pull/410), [Pull Request #417](https://github.com/w3c/did-resolution/pull/417); issues [#353](https://github.com/w3c/did-resolution/issues/353), [#377](https://github.com/w3c/did-resolution/issues/377), [#378](https://github.com/w3c/did-resolution/issues/378), [#379](https://github.com/w3c/did-resolution/issues/379), [#380](https://github.com/w3c/did-resolution/issues/380), [#382](https://github.com/w3c/did-resolution/issues/382), [#384](https://github.com/w3c/did-resolution/issues/384), [#397](https://github.com/w3c/did-resolution/issues/397) and [#405](https://github.com/w3c/did-resolution/issues/405).
- W3C, [DID Resolution Test Suite](https://github.com/w3c/did-resolution-test-suite), [Implementation report](https://w3c.github.io/did-resolution-test-suite/), [Dereferencing proof of concept, Pull Request #20](https://github.com/w3c/did-resolution-test-suite/pull/20) and its [test vectors at commit 6205e6e](https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/fixtures/did-urls.json).
- W3C, [DID Threat Model](https://w3c.github.io/did-threat-model/) (editor's draft).
- W3C, [Decentralized Identifiers (DIDs) v1.0](https://www.w3.org/TR/2022/REC-did-core-20220719/) and [DIDs v1.1, Candidate Recommendation of March 5, 2026](https://www.w3.org/TR/2026/CR-did-1.1-20260305/).
- W3C, [Controlled Identifiers v1.0](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/).
- W3C, [DID Resolution Extensions](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/) and [DID Document Properties Extensions](https://www.w3.org/TR/2025/NOTE-did-extensions-properties-20251211/).
- IETF, [RFC 3986 — Uniform Resource Identifier (URI): Generic Syntax](https://www.rfc-editor.org/rfc/rfc3986.html), Sections [3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5), [4.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-4.2), [5.2.2](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.2) and [5.2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-5.2.4); [RFC 9457 — Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html).
- WHATWG, [URL Standard](https://url.spec.whatwg.org/#double-dot-path-segment).
- DIF, [The did:webvh DID Method v1.0](https://identity.foundation/didwebvh/v1.0/#did-url-path-resolution) and the [didwebvh-ts library](https://github.com/decentralized-identity/didwebvh-ts/blob/1d2da27a9e4aceb7dcf76f0ff6d4bc9bc2c42a9a/src/did-document.ts).
