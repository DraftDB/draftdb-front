import React from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Toaster } from '../toaster';
import { toast } from '../use-toast';

describe('Toaster', () => {
    it('garde les erreurs précédentes, trois au plus, la plus récente devant', () => {
        render(<Toaster />);
        act(() => {
            ['un', 'deux', 'trois', 'quatre'].forEach((titre) =>
                toast({ title: titre, variant: 'destructive' })
            );
        });
        expect(screen.queryByText('un')).toBeNull();
        const profondeur = (titre: string) =>
            Number(screen.getByText(titre).closest('li')?.style.zIndex);
        expect(profondeur('quatre')).toBeGreaterThan(profondeur('trois'));
        expect(profondeur('trois')).toBeGreaterThan(profondeur('deux'));
    });

    it('se déplie quand le focus entre dans une carte', () => {
        render(<Toaster />);
        act(() => {
            toast({ title: 'ancienne' });
            toast({ title: 'récente' });
        });
        const carte = screen.getByText('ancienne').closest('li')!;
        expect(carte.style.scale).not.toBe('1');
        fireEvent.focus(carte);
        expect(carte.style.scale).toBe('1');
    });
});
