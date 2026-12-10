import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Link } from '../link';

describe('Link', () => {
    it('ajoute noopener noreferrer quand le lien ouvre un nouvel onglet', () => {
        render(
            <Link href="https://example.com" target="_blank">
                externe
            </Link>
        );
        expect(screen.getByText('externe')).toHaveAttribute(
            'rel',
            'noopener noreferrer'
        );
    });

    it('garde un rel fourni explicitement', () => {
        render(
            <Link href="https://example.com" target="_blank" rel="noopener">
                explicite
            </Link>
        );
        expect(screen.getByText('explicite')).toHaveAttribute(
            'rel',
            'noopener'
        );
    });

    it("n'ajoute pas de rel à un lien interne", () => {
        render(<Link href="/templates">interne</Link>);
        expect(screen.getByText('interne')).not.toHaveAttribute('rel');
    });
});
