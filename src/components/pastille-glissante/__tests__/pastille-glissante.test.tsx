import React from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Tabs, TabsList, TabsTrigger } from '@/components/tabs/tabs';
import { PastilleGlissante } from '../pastille-glissante';

const pastille = (conteneur: HTMLElement) =>
    conteneur.querySelector<HTMLElement>('.glisse');

describe('PastilleGlissante', () => {
    it('reste cachée tant que rien n’est choisi, puis suit le choix', async () => {
        const { container } = render(
            <ul>
                <PastilleGlissante as="li" />
                <li>
                    <button data-active="false">Tables</button>
                </li>
            </ul>
        );
        expect(pastille(container)?.hidden).toBe(true);

        await act(async () => {
            screen.getByText('Tables').setAttribute('data-active', 'true');
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(pastille(container)?.hidden).toBe(false);
    });

    it('n’ajoute rien à la liste des onglets lue à voix haute', () => {
        const { container } = render(
            <Tabs defaultValue="a">
                <TabsList>
                    <TabsTrigger value="a">Zones</TabsTrigger>
                    <TabsTrigger value="b">Notes</TabsTrigger>
                </TabsList>
            </Tabs>
        );
        expect(screen.getAllByRole('tab')).toHaveLength(2);
        expect(pastille(container)?.getAttribute('aria-hidden')).toBe('true');
    });
});
