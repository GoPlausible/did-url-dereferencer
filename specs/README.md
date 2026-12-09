# Specifications

Copies of the specifications and registries this implementation follows, retrieved on 2026-12-09 from the dated
URLs below. The code cites them by section; each section link in the [README](../README.md) goes to the published
version.

- **W3C and WHATWG documents:** neither body publishes a PDF or Markdown edition, so these are PDFs printed with
  headless Google Chrome from the official HTML retrieved on 2026-12-09. The pages that use relative links or images
  (DID v1.0, DID v1.1, both DID Resolution copies and the URL Standard) were printed on 2026-12-10 with a `<base>`
  element set to their official address, so that their links and diagrams resolve as on the official site. Nothing
  else in any document was changed.
- **RFCs:** kept in their canonical plain-text form.
- **IANA registries:** kept as the CSV files IANA publishes.
- **The DID Resolution editor's draft:** the [editor's draft](https://w3c.github.io/did-resolution/) is written in
  ReSpec, which builds the page in the browser, so its static HTML was produced on 2026-12-09 by W3C's
  [spec generator](https://github.com/w3c/spec-generator)
  ([the request used](https://www.w3.org/publications/spec-generator/?type=respec&url=https%3A%2F%2Fw3c.github.io%2Fdid-resolution%2F%3FpublishDate%3D2026-11-30)), with the date set to that of its latest commit,
  [`71af474`](https://github.com/w3c/did-resolution/commit/71af474afb0df7478786444a4d1898ee17992c4c) (30 November
  2026, still the latest on 2026-12-09). That HTML was then printed like the other W3C documents.
  - Its text is the same as the Candidate Recommendation Draft's, word for word, except for the status wording
    ("Editor's Draft"), its "This version" address, and the Candidate Recommendation Draft's own paragraph on what such
    a draft is. Compared on 2026-12-09.

| File | Document | Version | Source | License |
|---|---|---|---|---|
| `did-resolution-1.0-CRD-20261130.pdf` | Decentralized Identifier Resolution (DID Resolution) v1.0 | W3C Candidate Recommendation Draft, 30 November 2026 | [w3.org](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `did-resolution-1.0-ED-20261130.pdf` | Decentralized Identifier Resolution (DID Resolution) v1 | W3C Editor's Draft, 30 November 2026 (commit [`71af474`](https://github.com/w3c/did-resolution/commit/71af474afb0df7478786444a4d1898ee17992c4c)) | [w3c.github.io](https://w3c.github.io/did-resolution/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `did-1.1-CR-20260305.pdf` | Decentralized Identifiers (DIDs) v1.1 | W3C Candidate Recommendation Snapshot, 5 March 2026 | [w3.org](https://www.w3.org/TR/2026/CR-did-1.1-20260305/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `did-core-1.0-REC-20220719.pdf` | Decentralized Identifiers (DIDs) v1.0 | W3C Recommendation, 19 July 2022 | [w3.org](https://www.w3.org/TR/2022/REC-did-core-20220719/) | [W3C Software and Document Notice and License (2015)](https://www.w3.org/Consortium/Legal/2015/copyright-software-and-document) |
| `cid-1.0-REC-20250515.pdf` | Controlled Identifiers v1.0 | W3C Recommendation, 15 May 2025 | [w3.org](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `did-extensions-resolution-NOTE-20261111.pdf` | DID Resolution Extensions | W3C Group Note, 11 November 2026 | [w3.org](https://www.w3.org/TR/2026/NOTE-did-extensions-resolution-20261111/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `did-extensions-properties-NOTE-20251211.pdf` | DID Extensions Properties | W3C Group Note, 11 December 2025 | [w3.org](https://www.w3.org/TR/2025/NOTE-did-extensions-properties-20251211/) | [W3C Software and Document License](https://www.w3.org/copyright/software-license-2023/) |
| `rfc3986.txt` | RFC 3986, Uniform Resource Identifier (URI): Generic Syntax | January 2005 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc3986.html) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `rfc3987.txt` | RFC 3987, Internationalized Resource Identifiers (IRIs) | January 2005 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc3987.html) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `rfc5234.txt` | RFC 5234, Augmented BNF for Syntax Specifications: ABNF | January 2008 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc5234.txt) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `rfc6890.txt` | RFC 6890, Special-Purpose IP Address Registries | April 2013 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc6890.txt) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `rfc9110.txt` | RFC 9110, HTTP Semantics | June 2022 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc9110.html) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `rfc9457.txt` | RFC 9457, Problem Details for HTTP APIs | July 2023 | [rfc-editor.org](https://www.rfc-editor.org/rfc/rfc9457.html) | [IETF Trust Legal Provisions](https://trustee.ietf.org/license-info) |
| `whatwg-url-standard.pdf` | WHATWG URL Standard | Living Standard, last updated 8 December 2026 | [url.spec.whatwg.org](https://url.spec.whatwg.org/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `iana-ipv4-special-registry.csv` | IANA IPv4 Special-Purpose Address Registry | as retrieved | [iana.org](https://www.iana.org/assignments/iana-ipv4-special-registry/) | IANA registry |
| `iana-ipv6-special-registry.csv` | IANA IPv6 Special-Purpose Address Registry | as retrieved | [iana.org](https://www.iana.org/assignments/iana-ipv6-special-registry/) | IANA registry |

What each is used for:
- **DID Resolution v1.0:** the algorithm itself ([§5](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#dereferencing)),
  DID parameters ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters)), errors
  ([§8](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#errors)) and the HTTP(S) binding the resolver client
  uses ([§9.1](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#bindings-https)).
- **DID v1.1:** DID and DID URL syntax ([§3.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#did-syntax),
  [§3.2](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#did-url-syntax)) and the `application/did` fragment rules
  ([§E.1](https://www.w3.org/TR/2026/CR-did-1.1-20260305/#application-did)).
- **DID v1.0:** `serviceEndpoint` forms ([§5.4](https://www.w3.org/TR/2022/REC-did-core-20220719/#services)) and the
  fragment rules of the media types most resolvers return
  ([§E.1](https://www.w3.org/TR/2022/REC-did-core-20220719/#application-did-json),
  [§E.2](https://www.w3.org/TR/2022/REC-did-core-20220719/#application-did-ld-json)).
- **Controlled Identifiers v1.0:** fragment resolution
  ([§3.4](https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution)).
- **The two DID extension notes:** the registered DID parameters and properties, and the absence of any registered
  handling strategy.
- **RFC 3986, RFC 3987, RFC 5234:** URI syntax, reference resolution, dot-segment removal, normalization, parameter
  value serialization and the ABNF notation.
- **RFC 6890 and the IANA registries:** the destination policy for fetched resource URLs.
- **RFC 9110, RFC 9457:** the `Accept` header and the error objects of the HTTP(S) binding.
- **WHATWG URL Standard:** how runtimes actually parse the URLs the Default Service Handler builds.
