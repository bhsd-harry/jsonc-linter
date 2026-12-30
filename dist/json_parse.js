// eslint-disable-next-line @stylistic/multiline-comment-style
/*
    json_parse.js
    2016-05-02

    Public Domain.

    NO WARRANTY EXPRESSED OR IMPLIED. USE AT YOUR OWN RISK.

    This file creates a jsonParse function.

        jsonParse(text)
            This method parses a JSON text and throws a SyntaxError exception.

    This is a reference implementation. You are free to copy, modify, or redistribute.

    Original source:
        https://github.com/douglascrockford/JSON-js/blob/107fc93c94aa3a9c7b48548631593ecf3aac60d2/json_parse.js

    Modifications:
        - Only returns errors and warnings instead of the parsed value.
        - Better agreement with JSON specification.
        - Warnings for duplicate object keys and unsafe integers.

    This code should be minified before deployment.
    See http://javascript.crockford.com/jsmin.html

    USE YOUR OWN COPY. IT IS EXTREMELY UNWISE TO LOAD CODE FROM SERVERS YOU DO NOT CONTROL.
*/
const controlChars = new Map([
    ['\b', 'b'],
    ['\f', 'f'],
    ['\n', 'n'],
    ['\r', 'r'],
    ['\t', 't'],
]), escapee = new Map([
    ...[...controlChars].map(([k, v]) => [v, k]),
    ...['"', '\\', '/'].map(c => [c, c]),
]), spaces = new Set([' ', '\t', '\n', '\r']), constants = new Set(['true', 'false', 'null']), nullLike = new Set(['undefined', 'nan', 'infinity']);
const stringify = (c) => {
    if (c === '') {
        return 'end of input';
    }
    return c === '"' ? `'"'` : JSON.stringify(c);
};
const toUnicode = (code) => String.raw `\u${code.toString(16).padStart(4, '0')}`;
const isDigit = (c) => c >= '0' && c <= '9';
const factory = (jsonc) => {
    // This is a function that can parse a JSON text.
    // It is a simple, recursive descent parser.
    // It does not use eval or regular expressions,
    // so it can be used as a model for implementing a JSON parser in other languages.
    // We are defining the function inside of another function to avoid creating global variables.
    let at; // The index of the current character
    let ch; // The current character
    let text;
    let warnings;
    const prepareError = (e, suggestions, from, to) => {
        if (from === undefined) {
            e.from = at - 1;
        }
        else {
            e.from = from;
            e.to = Math.min(to !== null && to !== void 0 ? to : at - 1, text.length);
        }
        e.suggestions = Array.isArray(suggestions) ? suggestions : [suggestions];
    };
    const warn = (message, suggestions, from, to) => {
        // Log warning when something is wrong.
        const warning = {
            message,
            severity: 'warning',
        };
        prepareError(warning, suggestions, from, to);
        warnings.push(warning);
    };
    const error = (message, suggestions, from, to) => {
        // Call error when something is wrong.
        const e = {
            warnings,
            message,
            severity: 'error',
        };
        prepareError(e, suggestions, from, to);
        throw e;
    };
    const next = (c, suggestion = []) => {
        // If a c parameter is provided, verify that it matches the current character.
        if (c && c !== ch) {
            error(`Expected ${stringify(c)} instead of ${stringify(ch)}`, suggestion);
        }
        // Get the next character. When there are no more characters, return the empty string.
        ch = text.charAt(at);
        at++;
        return ch;
    };
    const move = (pos) => {
        at = pos;
        ch = text.charAt(at - 1);
    };
    const suggestString = (num, from, to = at - 1) => ({
        range: [from, to],
        text: `"${num}"`,
        desc: 'Convert to string',
    });
    const suggestZero = () => ({
        range: [at - 1, at - 1],
        text: '0',
        desc: 'Prepend 0',
    });
    const suggestEscape = (from) => ({
        range: [from, from],
        text: '\\',
        desc: 'Escape backslash',
    });
    const suggestDoubleQuotes = (from, to, padding = 1) => {
        try {
            const str = text.slice(from - 1 + padding, to - padding);
            return padding && str.includes(String.raw `\"`)
                ? []
                : {
                    range: [from - 1, to],
                    text: padding
                        ? `"${str.replace(/"/gu, String.raw `\"`)}"`
                        : JSON.stringify(str),
                    desc: 'Use double quotes',
                };
        }
        catch {
            return [];
        }
    };
    const suggestQuotes = (from, pos, padding = 0) => {
        if (pos !== undefined) {
            move(pos + 1);
            white(true);
            if (ch === ':') {
                return suggestDoubleQuotes(from, pos, padding);
            }
        }
        return [];
    };
    const suggestCloseString = () => ({
        range: [at - 1, at - 1],
        text: '"',
        desc: 'Close string',
    });
    const suggestNoComma = (from) => ({
        range: [from, from + 1],
        text: '',
        desc: 'Remove comma',
    });
    const suggestComma = (from) => ({
        range: [from, from],
        text: ',',
        desc: 'Insert comma',
    });
    const suggestNoComment = (to, space = '') => ({
        range: [at - 1, to],
        text: space,
        desc: 'Remove comment',
    });
    const suggestRemoveComment = () => {
        if (ch === '/') {
            if (text.charAt(at) === '/') {
                const re = /$|[\r\n]/gu;
                re.lastIndex = at;
                return suggestNoComment(re.exec(text).index);
            }
            else if (text.charAt(at) === '*') {
                const closing = text.indexOf('*/', at + 1);
                return suggestNoComment(closing === -1 ? text.length : closing + 2, closing === -1 ? '' : ' ');
            }
        }
        return [];
    };
    const suggestNull = (from, to) => ({
        range: [from, to],
        text: 'null',
        desc: 'Use null',
    });
    const suggestInsertNull = () => ({
        range: [at - 1, at - 1],
        text: 'null',
        desc: 'Insert null',
    });
    const suggestRbrack = (inComment, from = at - 1) => ({
        range: [from, at - 1],
        text: `${inComment ? '\n' : ''}]`,
        desc: 'Close array',
    });
    const suggestRbrace = (inComment, from = at - 1) => ({
        range: [from, at - 1],
        text: `${inComment ? '\n' : ''}}`,
        desc: 'Close object',
    });
    const throwNumericSeparator = () => {
        const re = /$|[^\d_]/gu;
        re.lastIndex = at - 1;
        const { index } = re.exec(text);
        return error('Bad number', {
            range: [at - 1, index],
            text: text.slice(at - 1, index).replace(/_/gu, ''),
            desc: 'Remove underscores',
        });
    };
    const throwUnexpected = (suggestion) => error(`Unexpected ${stringify(ch)}`, suggestion);
    const number = () => {
        // Parse a number value.
        let string = '';
        const from = at - 1;
        if (ch === '-') {
            string = '-';
            next();
        }
        if (ch === '0') {
            string += ch;
            next();
            if (isDigit(ch)) {
                const re = /[1-9]|0(?!\d)/gu;
                re.lastIndex = at - 1;
                error('Bad number', {
                    range: [at - 2, re.exec(text).index],
                    text: '',
                    desc: 'Trim leading 0',
                });
            }
            else {
                const lc = ch.toLowerCase();
                let re;
                let base;
                let message;
                switch (lc) {
                    case 'x':
                        re = /$|[^\da-f_]/giu;
                        base = 16;
                        message = 'Hexadecimal';
                        break;
                    case 'b':
                        re = /$|[^01_]/gu;
                        base = 2;
                        message = 'Binary';
                        break;
                    case 'o':
                        re = /$|[^0-7_]/gu;
                        base = 8;
                        message = 'Octal';
                    // no default
                }
                if (re) {
                    re.lastIndex = at;
                    const { index } = re.exec(text), digits = text.slice(at, index).replace(/_/gu, '');
                    if (digits) {
                        const isBigInt = text.charAt(index) === 'n' && !/[\w$]/u.test(text.charAt(index + 1));
                        if (isBigInt || !/[\w$]/u.test(text.charAt(index))) {
                            const end = isBigInt ? index + 1 : index, num = parseInt(digits, base), msg = `${message} number`;
                            if (!Number.isSafeInteger(num)) {
                                error(msg, suggestString(text.slice(from, end), from, end));
                            }
                            const dec = {
                                range: [at - 2, end],
                                text: String(num),
                                desc: 'Convert to decimal',
                            };
                            error(msg, isBigInt ? [suggestString(text.slice(from, end), from, end), dec] : dec);
                        }
                    }
                }
            }
        }
        else if (ch !== '0' && isDigit(ch)) {
            while (isDigit(ch)) {
                string += ch;
                next();
            }
        }
        else {
            let suggestion = [];
            if (ch === '.') {
                suggestion = suggestZero();
            }
            else if (spaces.has(ch)) {
                const pos = at;
                white(true, false);
                if (isDigit(ch)) {
                    suggestion = {
                        range: [pos - 1, at - 1],
                        text: '',
                        desc: 'Remove whitespace',
                    };
                }
                move(pos);
            }
            else if (/^Infinity(?![\w$])/u.test(text.slice(at - 1, at + 8))) {
                suggestion = suggestNull(at - 2, at + 7);
            }
            error('No number after minus sign', suggestion);
        }
        if (ch === '_') {
            throwNumericSeparator();
        }
        else if (ch === 'n' && !/[\w$]/u.test(text.charAt(at))) {
            const suggestions = [suggestString(`${string}n`, from, at)], value = Number(string);
            if (Number.isSafeInteger(value)) {
                suggestions.push({
                    range: [at - 1, at],
                    text: '',
                    desc: 'Remove "n"',
                });
            }
            error('Bad number', suggestions);
        }
        else if (!['.', 'e', 'E'].includes(ch)) {
            const value = Number(string);
            if (!Number.isSafeInteger(value)) {
                warn('Not a safe integer', suggestString(string, from), from);
            }
            return;
        }
        if (ch === '.') {
            string += '.';
            next();
            if (ch < '0' || ch > '9') {
                error('Unterminated fractional number', spaces.has(ch) || ['', 'e', 'E', ',', ']', '}'].includes(ch)
                    ? [
                        {
                            range: [at - 2, at - 1],
                            text: '',
                            desc: 'Remove decimal point',
                        },
                        {
                            range: [at - 1, at - 1],
                            text: '0',
                            desc: 'Append 0',
                        },
                    ]
                    : []);
            }
            while (isDigit(ch)) {
                string += ch;
                next();
            }
        }
        if (ch === '_') { // eslint-disable-line unicorn/prefer-else-if
            throwNumericSeparator();
        }
        else if (ch === 'e' || ch === 'E') {
            string += ch;
            next();
            // @ts-expect-error `ch` modified
            if (ch === '-' || ch === '+') {
                string += ch;
                next();
            }
            let hasDigits = false;
            while (isDigit(ch)) {
                hasDigits = true;
                string += ch;
                next();
            }
            if (hasDigits && ch === '_') {
                throwNumericSeparator();
            }
        }
        const value = Number(string);
        if (Number.isNaN(value)) {
            error('Bad number', /[+-]$/u.test(string) && /^[+-]\d/u.test(text.slice(at - 1, at + 1))
                ? {
                    range: [at - 2, at - 1],
                    text: '',
                    desc: 'Remove first sign',
                }
                : []);
        }
        else if (!Number.isFinite(value)) {
            warn('Numeric overflow', suggestString(string, from), from);
        }
    };
    const string = () => {
        // Parse a string value.
        var _a;
        // When parsing for string values, we must look for " and \ characters.
        if (ch === '"') {
            let value = '', surrogate = -1;
            while (next()) {
                if (ch === '"') {
                    if (surrogate !== -1) {
                        warn('Unpaired surrogate', [], surrogate, at - 1);
                    }
                    next();
                    return value;
                }
                const from = at - 1;
                let cur;
                if (ch === '\\') {
                    next();
                    if (ch === 'u') {
                        let i = 0;
                        let uffff = 0;
                        for (; i < 4; i++) {
                            const hex = parseInt(next(), 16);
                            if (!isFinite(hex)) {
                                break;
                            }
                            uffff = uffff * 16 + hex;
                        }
                        if (i < 4) {
                            const suggestions = [suggestEscape(from)];
                            if (i) {
                                suggestions.push({
                                    range: [from + 2, from + 2],
                                    text: '0'.repeat(4 - i),
                                    desc: 'Pad with 0',
                                });
                            }
                            else if (ch === '{') {
                                const re = /$|[^\da-f]/giu;
                                re.lastIndex = at;
                                const { index } = re.exec(text);
                                if (index !== at && text.charAt(index) === '}') {
                                    const hex = parseInt(text.slice(at, index), 16);
                                    if (hex <= 1114111) {
                                        suggestions.push({
                                            range: [at - 3, index + 1],
                                            text: hex <= 65535
                                                ? toUnicode(hex)
                                                : String.fromCodePoint(hex).split('')
                                                    // oxlint-disable-next-line unicorn/prefer-code-point
                                                    .map(c => toUnicode(c.charCodeAt(0)))
                                                    .join(''),
                                            desc: 'Convert to unicode',
                                        });
                                    }
                                }
                            }
                            error('Bad unicode escape', suggestions, from);
                        }
                        cur = String.fromCodePoint(uffff);
                    }
                    else if (escapee.has(ch)) {
                        cur = escapee.get(ch);
                    }
                    else {
                        const suggestions = [suggestEscape(from)];
                        switch (ch) {
                            case "'":
                                suggestions.push({
                                    range: [from, from + 1],
                                    text: '',
                                    desc: 'Remove backslash',
                                });
                                break;
                            case 'v':
                                suggestions.push({
                                    range: [at - 1, at],
                                    text: 'u000b',
                                    desc: 'Convert to unicode',
                                });
                                break;
                            case '0': {
                                const [octal] = /^[0-7]{1,3}/u.exec(text.slice(at - 1, at + 2));
                                suggestions.push({
                                    range: [at - 2, at - 1 + octal.length],
                                    text: toUnicode(parseInt(octal, 8)),
                                    desc: 'Convert to unicode',
                                });
                                break;
                            }
                            case 'x':
                                if (/^[\da-f]{2}$/iu.test(text.slice(at, at + 2))) {
                                    suggestions.push({
                                        range: [at - 1, at],
                                        text: 'u00',
                                        desc: 'Convert to unicode',
                                    });
                                }
                            // no default
                        }
                        error('Bad escaped character', suggestions, from, at);
                    }
                }
                else if (ch < ' ') {
                    const suggestions = [
                        {
                            range: [at - 1, at],
                            text: controlChars.has(ch)
                                ? `\\${controlChars.get(ch)}`
                                : toUnicode(ch.codePointAt(0)),
                            desc: 'Escape control char',
                        },
                    ];
                    if (ch === '\n' || ch === '\r' && text.charAt(at) === '\n') {
                        suggestions.push(suggestCloseString());
                        if (ch === '\r') {
                            suggestions[0].range[1]++;
                            suggestions[0].text = String.raw `\r\n`;
                        }
                    }
                    else if (ch !== '\t') {
                        suggestions.push({
                            range: [at - 1, at],
                            text: '',
                            desc: 'Remove control char',
                        });
                    }
                    error('Bad control character', suggestions, from, at);
                }
                else {
                    cur = ch;
                }
                const isLow = cur >= '\uDC00' && cur <= '\uDFFF';
                if (surrogate === -1 && isLow) {
                    warn('Unpaired surrogate', [], from, at);
                }
                else if (surrogate !== -1 && !isLow) {
                    warn('Unpaired surrogate', [], surrogate, from);
                }
                surrogate = cur >= '\uD800' && cur <= '\uDBFF' ? from : -1;
                value += cur;
            }
        }
        else {
            const pos = at;
            let suggestion = [];
            if (ch === "'") {
                const i = text.indexOf("'", at) + 1;
                if (i && text.charAt(i - 2) !== '\\') {
                    suggestion = suggestQuotes(at, i, 1);
                }
            }
            else if (/[\p{ID_Continue}$]/u.test(ch)) {
                const re = /[^\p{ID_Continue}$]/gu;
                re.lastIndex = at;
                suggestion = suggestQuotes(at, (_a = re.exec(text)) === null || _a === void 0 ? void 0 : _a.index);
            }
            move(pos);
            error(`Expected '"' instead of ${JSON.stringify(ch)}`, suggestion);
        }
        return error('Unterminated string', suggestCloseString());
    };
    const white = (peeking, comment = jsonc) => {
        // Skip whitespace and comments (JSONC).
        while (ch) {
            // Skip whitespace.
            while (ch && spaces.has(ch)) {
                next();
            }
            if (comment && ch === '/') {
                const from = at - 1;
                const peek = text.charAt(at);
                if (peek === '/') {
                    // Skip single-line comments.
                    next(); // skip /
                    next(); // skip /
                    // @ts-expect-error `ch` modified
                    while (ch && ch !== '\n' && ch !== '\r') {
                        next();
                    }
                    if (ch) {
                        continue;
                    }
                    return true;
                }
                else if (peek === '*') {
                    // Skip multi-line comments.
                    next(); // skip /
                    next(); // skip *
                    // @ts-expect-error `ch` modified
                    while (ch && (ch !== '*' || text.charAt(at) !== '/')) {
                        next();
                    }
                    if (ch === '*') {
                        next(); // skip *
                        next(); // skip /
                        continue;
                    }
                    if (peeking) {
                        return true;
                    }
                    error('Unterminated block comment', {
                        range: [at - 1, at - 1],
                        text: '*/',
                        desc: 'Close comment',
                    }, from);
                }
            }
            break;
        }
        return false;
    };
    const word = () => {
        // true, false, or null.
        let suggestion = [];
        const re = /$|[^\w$]/gu;
        re.lastIndex = at - 1;
        const { index } = re.exec(text);
        const w = text.slice(at - 1, index);
        const lc = w.toLowerCase();
        if (lc !== w && constants.has(lc)) {
            suggestion = {
                range: [at - 1, index],
                text: w.toLowerCase(),
                desc: 'Convert to lowercase',
            };
        }
        else if (nullLike.has(lc)) {
            suggestion = suggestNull(at - 1, index);
        }
        switch (ch) {
            case 't':
                next();
                next('r', suggestion);
                next('u', suggestion);
                next('e', suggestion);
                return;
            case 'f':
                next();
                next('a', suggestion);
                next('l', suggestion);
                next('s', suggestion);
                next('e', suggestion);
                return;
            case 'n':
                next();
                next('u', suggestion);
                next('l', suggestion);
                next('l', suggestion);
                return;
            default:
                throwUnexpected(suggestion);
        }
    };
    const array = () => {
        // Parse an array value.
        next();
        let inComment = white();
        if (ch === ']') {
            next();
            return; // empty array
        }
        else if (jsonc && ch === ',') {
            const comma = at - 1, suggestions = [suggestNoComma(comma), suggestInsertNull()];
            next();
            white();
            next(']', suggestions);
            warn('Leading comma in array', suggestions, comma, comma + 1);
            return;
        }
        let from;
        while (ch) {
            if (ch === ']') {
                if (jsonc) {
                    next();
                    return;
                }
                error('Trailing comma in array', suggestNoComma(from), from, from + 1);
            }
            else if (ch === ',') {
                throwUnexpected([suggestNoComma(at - 1), suggestInsertNull()]);
            }
            value();
            from = at - 1;
            inComment = white();
            if (ch === ']') {
                next();
                return;
            }
            else if (ch === ',') {
                from = at - 1;
                next();
                inComment = white();
            }
            else {
                let suggestion = [];
                if (ch === '') {
                    suggestion = suggestRbrack(inComment);
                }
                else if (/^(?:[{["]|-?\d|(?:true|false|null)(?![\w$]))/u.test(text.slice(at - 1, at + 5))) {
                    suggestion = suggestComma(from);
                }
                error(`Expected "," or "]" instead of ${stringify(ch)}`, suggestion);
            }
        }
        error('Unterminated array', suggestRbrack(inComment, jsonc ? undefined : from));
    };
    const object = () => {
        // Parse an object value.
        const keys = new Map();
        next();
        let inComment = white();
        if (ch === '}') {
            next();
            return; // empty object
        }
        else if (jsonc && ch === ',') {
            warn('Leading comma in object', suggestNoComma(at - 1));
            next();
            white();
            next('}');
            return;
        }
        let from;
        while (ch) {
            if (ch === '}') {
                if (jsonc) {
                    next();
                    return;
                }
                error('Trailing comma in object', suggestNoComma(from), from, from + 1);
            }
            from = at;
            const key = string();
            const to = at - 2;
            white();
            next(':', {
                range: [to + 1, to + 1],
                text: ':',
                desc: 'Insert colon',
            });
            if (key) {
                const val = keys.get(key);
                if (val) {
                    if (val !== true) {
                        warn(`Duplicate key ${stringify(key)}`, [], val[0], val[1]);
                        keys.set(key, true);
                    }
                    warn(`Duplicate key ${stringify(key)}`, [], from, to);
                }
                else {
                    keys.set(key, [from, to]);
                }
            }
            else {
                warn('Empty key', [], from, to);
            }
            white();
            if (ch === '') {
                throwUnexpected([]);
            }
            value();
            from = at - 1;
            inComment = white();
            if (ch === '}') {
                next();
                return;
            }
            else if (ch === ',') {
                from = at - 1;
                next();
                inComment = white();
            }
            else {
                let suggestion = [];
                if (ch === '"') {
                    suggestion = suggestComma(from);
                }
                else if (ch === '') {
                    suggestion = suggestRbrace(inComment);
                }
                error(`Expected "," or "}" instead of ${stringify(ch)}`, suggestion);
            }
        }
        error('Unterminated object', suggestRbrace(inComment, jsonc ? undefined : from));
    };
    const value = () => {
        // Parse a JSON value. It could be an object, an array, a string, a number,
        // or a word.
        let suggestion = [];
        white();
        switch (ch) {
            case '':
                return;
            case '{':
                object();
                return;
            case '[':
                array();
                return;
            case '"':
                return string(); // eslint-disable-line consistent-return
            case "'": {
                const pos = text.indexOf("'", at) + 1;
                if (pos && text.charAt(pos - 2) !== '\\') {
                    suggestion = suggestDoubleQuotes(at, pos);
                }
                break;
            }
            case '-':
                number();
                return;
            case '/':
                suggestion = suggestRemoveComment();
                break;
            case '+': {
                const pos = at;
                next();
                white(true, false);
                if (isDigit(ch)) {
                    suggestion = {
                        range: [pos - 1, at - 1],
                        text: '',
                        desc: 'Remove plus sign',
                    };
                }
                move(pos);
                break;
            }
            case '.':
                if (isDigit(text.charAt(at))) {
                    suggestion = suggestZero();
                }
                break;
            default:
                (isDigit(ch) ? number : word)();
                return;
        }
        throwUnexpected(suggestion);
    };
    // Return the jsonParse function. It will have access to all of the above
    // functions and variables.
    return (source) => {
        text = source;
        warnings = [];
        at = 0;
        ch = ' ';
        value();
        white();
        if (ch) {
            error('Syntax error', suggestRemoveComment());
        }
        else if (warnings.length > 0) {
            throw { warnings };
        }
    };
};
export const jsonParse = /* #__PURE__ */ factory(), jsoncParse = /* #__PURE__ */ factory(true);
