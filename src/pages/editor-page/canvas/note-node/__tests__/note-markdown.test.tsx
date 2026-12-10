import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { NoteMarkdown } from '../note-markdown';

const renderNote = (content: string) =>
    render(<NoteMarkdown content={content} />).container;

describe('NoteMarkdown', () => {
    afterEach(() => cleanup());

    describe('le HTML brut du contenu est ignoré', () => {
        it.each([
            [
                'iframe srcdoc',
                '<iframe srcdoc="<script>parent.alert(1)</script>"></iframe>',
                'iframe',
            ],
            ['script', '<script>alert(1)</script>', 'script'],
            ['style', '<style>body{display:none}</style>', 'style'],
            ['img onerror', '<img src="x" onerror="alert(1)">', 'img'],
            ['object', '<object data="evil.swf"></object>', 'object'],
            ['embed', '<embed src="evil.swf">', 'embed'],
            ['form', '<form action="https://evil.test"><input></form>', 'form'],
        ])('%s : aucun élément produit', (_nom, content, selecteur) => {
            const container = renderNote(content);
            expect(container.querySelector(selecteur)).toBeNull();
        });

        it('HTML mêlé à du Markdown : le Markdown reste rendu', () => {
            const container = renderNote(
                '**important**\n\n<iframe srcdoc="x"></iframe>\n\nfin'
            );
            expect(container.querySelector('iframe')).toBeNull();
            expect(container.querySelector('strong')?.textContent).toBe(
                'important'
            );
            expect(container.textContent).toContain('fin');
        });

        it('aucun attribut de gestionnaire d’événement n’est produit', () => {
            const container = renderNote(
                '<a href="#" onclick="alert(1)">x</a> <div onmouseover="alert(1)">y</div>'
            );
            const avecHandler = Array.from(
                container.querySelectorAll('*')
            ).filter((el) =>
                Array.from(el.attributes).some((a) => a.name.startsWith('on'))
            );
            expect(avecHandler).toHaveLength(0);
        });
    });

    describe('liens', () => {
        it('un lien javascript: est neutralisé', () => {
            const container = renderNote('[clic](javascript:alert(1))');
            const lien = container.querySelector('a');
            expect(lien).not.toBeNull();
            expect(lien?.getAttribute('href') ?? '').not.toMatch(
                /^\s*javascript:/i
            );
        });

        it('un lien https est conservé', () => {
            const container = renderNote('[doc](https://example.org/page)');
            expect(container.querySelector('a')?.getAttribute('href')).toBe(
                'https://example.org/page'
            );
        });
    });

    describe('le Markdown habituel est toujours rendu', () => {
        it('titres, emphase, listes, code et citation', () => {
            const container = renderNote(
                [
                    '# Titre',
                    '',
                    '*italique* et **gras**',
                    '',
                    '- un',
                    '- deux',
                    '',
                    '1. premier',
                    '',
                    '`code`',
                    '',
                    '> citation',
                ].join('\n')
            );
            expect(container.querySelector('h1')?.textContent).toBe('Titre');
            expect(container.querySelector('em')?.textContent).toBe('italique');
            expect(container.querySelector('strong')?.textContent).toBe('gras');
            expect(container.querySelectorAll('ul li')).toHaveLength(2);
            expect(container.querySelectorAll('ol li')).toHaveLength(1);
            expect(container.querySelector('code')?.textContent).toBe('code');
            expect(container.querySelector('blockquote')).not.toBeNull();
        });

        it('tableau GFM', () => {
            const container = renderNote('| a | b |\n|---|---|\n| 1 | 2 |');
            expect(container.querySelectorAll('th')).toHaveLength(2);
            expect(container.querySelectorAll('td')).toHaveLength(2);
        });
    });
});
