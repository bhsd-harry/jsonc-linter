# jsonc-linter

[![npm version](https://badge.fury.io/js/jsonc-linter.svg)](https://www.npmjs.com/package/jsonc-linter)
[![CodeQL](https://github.com/bhsd-harry/jsonc-linter/actions/workflows/codeql.yml/badge.svg)](https://github.com/bhsd-harry/jsonc-linter/actions/workflows/codeql.yml)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/501367de4d3244b896b995b40c785f86)](https://app.codacy.com/gh/bhsd-harry/jsonc-linter/dashboard)

> An ultra-lightweight (~3 kB), zero-dependency linter for JSON and JSONC,
> designed for high-signal syntax and data-integrity diagnostics with quick-fix
> suggestions.

Built for browser editors (such as [CodeMirror](https://codemirror.net/)), web
playgrounds, and edge runtimes where bundle size and actionable diagnostics
matter. Ships as ES module with built-in TypeScript declarations.

## Why This Linter?

* **Tiny Footprint:** Delivers full syntax and structural validation plus quick-fix
  suggestions in ~3 kB (gzipped) with zero dependencies.
* **JSON & JSONC Support:** Provides dedicated `lintJSON` and `lintJSONC` entry
  points for strict JSON or JSON with comments (`//`, `/* */`) and trailing commas.
* **Semantics Over Style:** Flags hard syntax errors alongside silent data
  hazards (duplicate keys, empty keys, unsafe integers and numeric overflows)
  while staying out of formatting and style decisions.
* **Rich Quick-Fix Suggestions:** Generates replacement suggestions for common
  mistakes without mutating your source text automatically.
* **Editor-Ready Output:** Provides both character offsets and line/column
  positions for direct integration into any editing surface.

## Production Use

This linter powers the JSON/JSONC diagnostics inside [`@bhsd/lezer-json`](https://www.npmjs.com/package/@bhsd/lezer-json)
(a CodeMirror 6 language pack) used in production across MediaWiki sites,
including Wikipedia.

## Installation

```bash
npm install jsonc-linter
```

## Quick Start

```ts
import {lintJSON, lintJSONC} from "jsonc-linter";
import type {JsonError} from "jsonc-linter";

const code = `{
	// Unquoted key
	name: "example"
}`;

// Lint as strict JSON
const jsonDiagnostics: JsonError[] = lintJSON(code);

console.log(jsonDiagnostics);
/*
[
	{
		message: `Expected '"' instead of "/"`,
		severity: "error",
		from: 3,
		line: 2,
		column: 2,
		suggestions: [],
	},
]
*/

// Lint as JSONC
const jsoncDiagnostics: JsonError[] = lintJSONC(code);

console.log(jsoncDiagnostics);
/*
[
	{
		message: `Expected '"' instead of "n"`,
		severity: "error",
		from: 20,
		line: 3,
		column: 2,
		suggestions: [
			{
				desc: "Use double quotes",
				range: [20, 24],
				text: '"name"',
			},
		],
	},
]
*/
```

## CLI

`jsonc-linter` includes a basic CLI designed for CI/CD pipelines and Git hooks.

```bash
npx jsonc-linter [options] <file...>
```

### Options

| Option | Description | Default |
| :----- | :---------- | :------ |
| `--json`<br>`--jsonc` | Force modes | Mode is inferred from file extension (.json vs .jsonc) |
| `-h`, `--help` | Print available options | |
| `-q`, `--quiet` | Report and exit `1` on errors | Report and exit `1` on errors and warnings |
| `-v`, `--version` | Print package version | |
| `--` | End of options | |

### Usage with `pre-commit`

To use `jsonc-linter` with [pre-commit](https://pre-commit.com/), add the
following to your [`.pre-commit-config.yaml`](https://pre-commit.com/#adding-pre-commit-plugins-to-your-project):

```yaml
repos:
  - repo: https://github.com/bhsd-harry/jsonc-linter
    rev: v0.3.1
    hooks:
      - id: jsonc-linter
      ## Optional: CLI args
      # - args: [-q]
```

Unlike standard `check-json` or `check-json5` hooks, it enforces strict JSONC
syntax while catching subtle JavaScript data-loss issues.

## Example Diagnostics & Quick-Fix Suggestions

### Syntax Errors

| Issue | JSON | JSONC | Quick-Fix Suggestion |
| - | :-: | :-: | - |
| Trailing comma (`[1, 2,]`, `{ "foo": 1, }`) | Error | Allowed | Remove trailing comma |
| Lonely comma in empty container (`[,]`, `{,}`) | Error | Warning<sup><a href="#fn-1">\[1\]</a></sup> | Remove comma |
| Comments (`// ...`, `/* ... */`) | Error | Allowed | Remove comment |
| Unclosed block comment (`/* ...`) | Error | Error | Remove or close comment |
| Unquoted object key (`{ foo: 1 }`) | Error | Error | Wrap key in double quotes (`"foo"`) |
| Single-quoted string (`'bar'`) | Error | Error | Convert to double quotes (`"bar"`) |
| Uppercase literal (`TRUE`, `Null`) | Error | Error | Convert to lowercase (`true`, `null`) |
| Invalid or non-standard number (`01`, `+1`, `.5`, `1.`, `0xFF`, `1_000`, `123n`) | Error | Error | Normalize number or convert to string |
| Unescaped control character (`U+0000`–`U+001F`) | Error | Error | Escape character (`\n`, `\uXXXX`) |
| Invalid escape sequence (`\v`, `\x20`, `\u{...}`) | Error | Error | Escape backslash (`\\`) or convert to `\uXXXX` |

<a name="fn-1" id="fn-1"></a><sup>1</sup> Accepted by permissive parsers like
MediaWiki, though rejected by standard JSONC parsers.

### Semantic Warnings

| Issue | JSON | JSONC | Quick-Fix Suggestion |
| - | :-: | :-: | - |
| Duplicate object keys | Warning | Warning | — |
| Empty object key (`{ "": 1 }`) | Warning | Warning | — |
| Unsafe integer (`> 2^53 - 1`) or `Infinity` overflow | Warning | Warning | Convert to string |
| Unpaired unicode surrogate (`\uD83D`, `\uDE00`) | Warning | Warning | — |
