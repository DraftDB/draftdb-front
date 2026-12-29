import type { editor } from 'monaco-editor';

// Mêmes couleurs de code que le site vitrine, sur fond sombre.
export const DarkTheme: editor.IStandaloneThemeData = {
    inherit: true,
    base: 'vs-dark',
    rules: [
        { token: 'keyword', foreground: '8fe3c6', fontStyle: 'bold' },
        { token: 'keyword.sql', foreground: '8fe3c6', fontStyle: 'bold' },
        { token: 'string', foreground: 'efb9df' },
        { token: 'string.sql', foreground: 'efb9df' },
        { token: 'number', foreground: 'a5cdf6' },
        { token: 'number.sql', foreground: 'a5cdf6' },
        { token: 'predefined.sql', foreground: 'a5cdf6' },
        { token: 'comment', foreground: '93aaa3' },
    ],
    encodedTokensColors: [],
    colors: {
        'editorBracketHighlight.foreground1': '#8fe3c6',
        'editorBracketHighlight.foreground2': '#a5cdf6',
        'editorBracketHighlight.foreground3': '#efb9df',
        'editor.background': '#0d211c',
        'editor.foreground': '#dff3ec',
        'editorLineNumber.foreground': '#647c75',
        'editorLineNumber.activeForeground': '#8fd9c0',
        'editor.selectionBackground': '#2b433d',
    },
};
