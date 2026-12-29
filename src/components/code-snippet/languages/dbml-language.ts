import type { Monaco } from '@monaco-editor/react';
import { DarkTheme } from '../themes/dark';
import { LightTheme } from '../themes/light';
import { dataTypes } from '@/lib/data/data-types/data-types';

export const setupDBMLLanguage = (monaco: Monaco) => {
    monaco.languages.register({ id: 'dbml' });

    // Define themes for DBML
    monaco.editor.defineTheme('dbml-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: 'comment', foreground: '93aaa3' }, // Comments
            { token: 'keyword', foreground: '8fe3c6' }, // Table, Ref keywords
            { token: 'string', foreground: 'efb9df' }, // Strings
            { token: 'annotation', foreground: 'dff3ec' }, // [annotations]
            { token: 'delimiter', foreground: 'a9c2ba' }, // Braces {}
            { token: 'operator', foreground: 'a9c2ba' }, // Operators
            { token: 'type', foreground: 'a5cdf6' }, // Data types
            { token: 'identifier', foreground: 'dff3ec' }, // Field names
        ],
        colors: DarkTheme.colors,
    });

    monaco.editor.defineTheme('dbml-light', {
        base: 'vs',
        inherit: true,
        rules: [
            { token: 'comment', foreground: '48605a' }, // Comments
            { token: 'keyword', foreground: '0b6655' }, // Table, Ref keywords
            { token: 'string', foreground: '8a3f78' }, // Strings
            { token: 'annotation', foreground: '28423c' }, // [annotations]
            { token: 'delimiter', foreground: '48605a' }, // Braces {}
            { token: 'operator', foreground: '48605a' }, // Operators
            { token: 'type', foreground: '1d5fa6' }, // Data types
            { token: 'identifier', foreground: '28423c' }, // Field names
        ],
        colors: LightTheme.colors,
    });

    const dataTypesNames = dataTypes.map((dt) => dt.name);
    const datatypePattern = dataTypesNames.join('|');

    // Language configuration for auto-closing brackets, comments, etc.
    monaco.languages.setLanguageConfiguration('dbml', {
        brackets: [
            ['{', '}'],
            ['[', ']'],
            ['(', ')'],
        ],
        autoClosingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"', notIn: ['string'] },
            { open: "'", close: "'", notIn: ['string'] },
            { open: '`', close: '`', notIn: ['string'] },
        ],
        surroundingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"' },
            { open: "'", close: "'" },
            { open: '`', close: '`' },
        ],
        comments: {
            lineComment: '//',
        },
    });

    monaco.languages.setMonarchTokensProvider('dbml', {
        keywords: ['Table', 'Ref', 'Indexes', 'Note', 'Enum', 'enum'],
        datatypes: dataTypesNames,
        operators: ['>', '<', '-'],

        tokenizer: {
            root: [
                // Comments
                [/\/\/.*$/, 'comment'],

                // Keywords - case insensitive
                [
                    /\b([Tt][Aa][Bb][Ll][Ee]|[Ee][Nn][Uu][Mm]|[Rr][Ee][Ff]|[Ii][Nn][Dd][Ee][Xx][Ee][Ss]|[Nn][Oo][Tt][Ee])\b/,
                    'keyword',
                ],

                // Annotations in brackets
                [/\[.*?\]/, 'annotation'],

                // Strings
                [/'''/, 'string', '@tripleQuoteString'],
                [/"([^"\\]|\\.)*$/, 'string.invalid'], // non-terminated string
                [/'([^'\\]|\\.)*$/, 'string.invalid'], // non-terminated string
                [/"/, 'string', '@string_double'],
                [/'/, 'string', '@string_single'],
                [/`.*?`/, 'string'],

                // Delimiters and operators
                [/[{}()]/, 'delimiter'],
                [/[<>-]/, 'operator'],
                [/:/, 'delimiter'],

                // Data types
                [new RegExp(`\\b(${datatypePattern})\\b`, 'i'), 'type'],

                // Numbers
                [/\d+/, 'number'],

                // Identifiers
                [/[a-zA-Z_]\w*/, 'identifier'],
            ],

            string_double: [
                [/[^\\"]+/, 'string'],
                [/\\./, 'string.escape'],
                [/"/, 'string', '@pop'],
            ],

            string_single: [
                [/[^\\']+/, 'string'],
                [/\\./, 'string.escape'],
                [/'/, 'string', '@pop'],
            ],

            tripleQuoteString: [
                [/[^']+/, 'string'],
                [/'''/, 'string', '@pop'],
                [/'/, 'string'],
            ],
        },
    });
};
