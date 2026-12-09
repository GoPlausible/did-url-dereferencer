# The WG's draft DID URL dereferencing suite

The W3C DID Working Group's draft test suite for DID URL dereferencing is
[pull request #20](https://github.com/w3c/did-resolution-test-suite/pull/20) ("POC DID URL Dereferencing Test Suite")
in [w3c/did-resolution-test-suite](https://github.com/w3c/did-resolution-test-suite). It was still open on 2026-12-09.

## What is here

| Path | Contents |
|---|---|
| [fixtures/](fixtures/) | Copied unchanged from the PR's branch at commit [`6205e6e`](https://github.com/wip-abramson/did-resolution-test-suite/commit/6205e6ee238a1b9671d4bdaac587e9f78685815e) (vectors version 0.1.0): [did-urls.json](fixtures/did-urls.json), the two resolution results, and the [resources](fixtures/resources/) the service endpoints point at, which the offline test serves |
| [LICENSE](LICENSE) | The suite's BSD 3-Clause License, under which the fixtures are used |
| [harness.ts](harness.ts) | Sets the dereferencer up as the suite's [README](https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/README.md) asks, runs the cases, and compares results by the README's rules |
| [run.ts](run.ts) | `npm run conformance`: runs every case over the network and writes the results file |
| [expected-crd.json](expected-crd.json) | The outcome of every case under the current spec text |
| [implementations/ThisDID.json](implementations/ThisDID.json) | The self-reported results file, in the suite's format |

## Results on 2026-12-09

Run live against the suite's GitHub Pages fixtures:
- **Agree:** 15 of the 25 cases agree with the vectors' expectations.
- **The `service` format before [PR #410](https://github.com/w3c/did-resolution/pull/410):** 12 cases write the `service`
  value with `#` (11 as `%23files` and the like, 1 as `did:test:deref%23files`). Since
  [w3c/did-resolution PR #410](https://github.com/w3c/did-resolution/pull/410), the value is the service id's fragment
  without `#` ([§3](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#did-parameters),
  [§5.2](https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/#service-selection-algorithm)), so these values match
  no service.
  - For 10 cases that changes the outcome to `DEREFERENCING_ERROR_SERVICE_NOT_FOUND` with the DID document: 9 differ
    from the vectors' expectations, and the 10th (`service-path-not-prefixed`) is skipped by its `null` expectation.
  - The other 2 still agree: `service-not-found` expects that error anyway, and `multiple-service-parameters` stops at
    `DEREFERENCING_ERROR_MULTIPLE_SERVICE_PARAMETERS` before any service is selected.
- **Current spec text:** all 25 results match [expected-crd.json](expected-crd.json).

The offline test [test/conformance.test.ts](../../test/conformance.test.ts) asserts the same.
