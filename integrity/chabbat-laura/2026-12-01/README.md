# CHABBATH.LAURA — integrity record (2026-12-01)

Candidate for [TechAndStream issue #885](https://github.com/Kvnbbg/french-dev-ai-tools/issues/885). This is an external distribution archive in the defensive security repository; it is **not** an installed or deployed application.

- File: [apply-chabbat-laura.mjs](./apply-chabbat-laura.mjs)
- SHA-256: `d87f4ea91cca3f328cf485860fe553f0780838829de5d3a773d52386ecfe5fbe`
- Git blob SHA-1: `156a3ebd3c69e7b12c56a876ae73320753995071`
- Exact size: 28,957 bytes (UTF-8, LF).
- Validation: Node syntax check passed; source hashes and anchors checked during preparation. Full React tests, build, and browser acceptance remain unverified.

## Verify before execution

Download the script and [SHA256SUMS](./SHA256SUMS) from the same **commit-pinned** directory. Independently compare the expected SHA-256 with the issue record. In their download directory:

```bash
sha256sum --strict -c SHA256SUMS
node --check apply-chabbat-laura.mjs
```

Only after verification, inspect the script. From a clean checkout of `Kvnbbg/french-dev-ai-tools`, run the downloaded script with the checkout path (dry run by default). Explicit `--apply` writes the reviewed candidate and runs targeted tests. Review the diff, run required typecheck/tests/build, and only then submit a PR. Never use curl | bash. No production credentials, database or payment changes are required.

The SHA-256 detects changed bytes, but does not establish publisher identity, audit the code, or replace a signature. Git blob hashes pin reviewed source versions; they are not a substitute for SHA-256 distribution integrity. No secret is included. This record does not grant authorization or automatically execute the script.
