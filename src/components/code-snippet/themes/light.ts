import type { editor } from 'monaco-editor';

// Mêmes couleurs de code que le site vitrine.
export const LightTheme: editor.IStandaloneThemeData = {
    inherit: true,
    base: 'vs',
    rules: [
        { token: 'keyword', foreground: '0b6655', fontStyle: 'bold' },
        { token: 'keyword.sql', foreground: '0b6655', fontStyle: 'bold' },
        { token: 'string', foreground: '8a3f78' },
        { token: 'string.sql', foreground: '8a3f78' },
        { token: 'number', foreground: '1d5fa6' },
        { token: 'number.sql', foreground: '1d5fa6' },
        { token: 'comment', foreground: '48605a' },
    ],
    encodedTokensColors: [],
    colors: {
        'editorBracketHighlight.foreground1': '#0b6655',
        'editorBracketHighlight.foreground2': '#1d5fa6',
        'editorBracketHighlight.foreground3': '#8a3f78',
        'editor.background': '#f4f8f6',
        'editor.foreground': '#28423c',
        'editorLineNumber.foreground': '#647c75',
        'editorLineNumber.activeForeground': '#0b6655',
        'editor.selectionBackground': '#bfe5d8',
    },
};
