#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { parseArgs, styleText } from 'util';
import { lintJSON, lintJSONC } from './index.js'; // Adjust to match your export
const helpText = `
Usage: jsonc-linter [options] <file...>

Options:
  --json          Force strict JSON mode (disallow comments & trailing commas)
  --jsonc         Force JSONC mode (allow comments & trailing commas)
  -h, --help      Print available options
  -q, --quiet     Report only errors (no warnings)
  -v, --version   Print package version
  --              End of options

By default, mode is inferred from file extension (.json vs .jsonc).
`;
let values, positionals;
(() => {
    try {
        ({ values, positionals } = parseArgs({
            allowPositionals: true,
            options: {
                json: { type: 'boolean' },
                jsonc: { type: 'boolean' },
                help: { type: 'boolean', short: 'h' },
                quiet: { type: 'boolean', short: 'q' },
                version: { type: 'boolean', short: 'v' },
            },
        }));
    }
    catch (e) {
        console.error(styleText('red', e.message));
        console.error(helpText);
        process.exitCode = 1;
        return;
    }
    if (values.help) {
        console.log(helpText);
        process.exitCode = 0;
        return;
    }
    if (values.version) {
        const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
        console.log(version);
        process.exitCode = 0;
        return;
    }
    if (values.json && values.jsonc) {
        console.error(styleText('red', 'Error: Cannot specify both --json and --jsonc.'));
        process.exitCode = 1;
        return;
    }
    if (positionals.length === 0) {
        console.error(styleText('red', 'Error: No input files specified.'));
        console.error(helpText);
        process.exitCode = 1;
        return;
    }
    /**
     * color the severity
     * @param severity problem severity
     */
    const coloredSeverity = (severity) => styleText(severity === 'error' ? 'red' : 'yellow', severity.padEnd(7));
    /**
     * generate plural form if necessary
     * @param n number of items
     * @param word item name
     */
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    let exiting = false, footer = '', nErr = 0, nWarn = 0;
    /**
     * log file error in the footer and set exit code to 1
     * @param file file path
     * @param message error message
     */
    const logFileError = (file, message) => {
        footer += `"${file}" ${message}\n`;
        exiting = true;
    };
    for (const file of new Set(positionals.map(f => path.resolve(f)))) {
        if (!fs.existsSync(file)) {
            logFileError(file, 'does not exist.');
            continue;
        }
        else if (fs.statSync(file).isDirectory()) {
            logFileError(file, 'is a directory.');
            continue;
        }
        let content;
        try {
            content = fs.readFileSync(file, 'utf8');
        }
        catch {
            logFileError(file, 'could not be read.');
            continue;
        }
        // Determine mode: explicit flag > file extension (.json = strict, otherwise jsonc)
        const lint = values.json || !values.jsonc && path.extname(file).toLowerCase() === '.json'
            ? lintJSON
            : lintJSONC;
        let problems = lint(content);
        if (values.quiet) {
            problems = problems.filter(({ severity }) => severity === 'error');
        }
        if (problems.length === 0) {
            continue;
        }
        exiting = true;
        console.error('\n%s', styleText('underline', file));
        let maxLineChars = 0, maxColChars = 0;
        for (const { line, column } of problems) {
            maxLineChars = Math.max(maxLineChars, String(line).length);
            maxColChars = Math.max(maxColChars, String(column).length);
        }
        for (const { message, severity, line, column, suggestions } of problems) {
            if (severity === 'error') {
                nErr++;
            }
            else {
                nWarn++;
            }
            console.error(`  ${styleText('dim', '%s:%s')}  %s  %s`, String(line).padStart(maxLineChars), String(column).padEnd(maxColChars), coloredSeverity(severity), `${message}.${(suggestions === null || suggestions === void 0 ? void 0 : suggestions.length)
                ? styleText('dim', ` Suggestion: ${suggestions.map(({ desc }) => desc[0].toLowerCase() + desc.slice(1))
                    .join(', or ')}.`)
                : ''}`);
        }
    }
    if (nErr || nWarn) {
        console.error(styleText(['red', 'bold'], '\n✖ %s (%s, %s)'), plural(nErr + nWarn, 'problem'), plural(nErr, 'error'), plural(nWarn, 'warning'));
        console.error();
    }
    if (footer) {
        console.error(footer);
    }
    process.exitCode = exiting ? 1 : 0;
})();
