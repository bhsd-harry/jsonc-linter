<!-- markdownlint-disable first-line-h1 line-length -->
## 0.3.1

*2027-01-01*

**Added**

- CLI usage now shows quick-fix hints for warnings and errors

**Fixed**

- Suggestions for non-decimal numbers with trailing `n` suffix ([BigInt](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt) literal in JavaScript)

## 0.3.0

*2026-12-29*

**Added**

- Warnings for unpaired unicode surrogates in strings

**Fixed**

- If the value of an invalid BigInt literal is not a safe integer, the only suggestion will be to convert it to a string
- No duplicate warning and error for the leading comma in a non-empty array (e.g., `[, 1]`) in JSONC

## 0.2.0

*2026-12-12*

**Added**

- Improved JSDoc annotations for exported functions and types

**Removed**

- Internal function `splitLines` that was unintentionally exported

## 0.1.0

*2026-12-09*

**Added**

- CLI and [pre-commit](https://pre-commit.com/) hook support
- Suggestions for invalid numbers with trailing `n` suffix ([BigInt](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt) literal in JavaScript)

## 0.0.0

*2026-12-08*

- Initial release
