# Changelog

Notable changes to `@particle-academy/fancy-file-commons`.

**BREAKING** marks anything that can stop working on upgrade. This package is
pre-1.0, so breaking changes land in MINOR releases — read those entries before
upgrading.

> Entries below **1.0** were reconstructed from git history when this file was
> introduced, so they summarise commit subjects rather than consumer impact.
> Everything from the next release onward is written by hand, in the same commit
> as the change.

---

## [Unreleased]

## [0.2.1] - 2027-01-01

### Security

- Security patch for the supported kit 0.4 line: diff alignment has one bounded
  work budget across lines, word segments and unified hunks. Over-budget regions
  produce reversible coarser changes, marked `coarse: true`; accepting/rejecting
  still restores the exact documents. Ordinary results and hunk ids are unchanged.
  **Consumer action:** upgrade if you compare text from others. Apps can set
  `maxLcsCells` (default 256,000,000) on the existing diff options.


## 0.2.0 — 2026-07-14

### Added

- **syntax:** add pure highlight primitives (tokenizer, highlightCode, HTML grammar, palettes)

## 0.1.1 — 2026-07-04

### Fixed

- security sweep — linear cleanPath + patched esbuild (v0.1.1)

## 0.1.0 — 2026-07-04

### Added

- fancy-file-commons — shared pure core for the Fancy file packages
