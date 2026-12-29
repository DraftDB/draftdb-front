import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { ElementMenuMaintenir } from '../element-menu-maintenir';
import { DUREE_MAINTIEN } from '../use-maintenir';

const onMaintenu = vi.fn();
const onClicCourt = vi.fn();

const afficher = () => {
    render(
        <DropdownMenu open>
            <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
                <ElementMenuMaintenir
                    onMaintenu={onMaintenu}
                    onClicCourt={onClicCourt}
                >
                    Supprimer
                </ElementMenuMaintenir>
            </DropdownMenuContent>
        </DropdownMenu>
    );
    return screen.getByRole('menuitem');
};

const attendre = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('ElementMenuMaintenir', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
    });
    afterEach(() => vi.useRealTimers());

    it('valide une seule fois après un appui complet, sans autre confirmation', () => {
        const entree = afficher();
        fireEvent.pointerDown(entree, { button: 0 });
        attendre(DUREE_MAINTIEN);
        fireEvent.pointerUp(entree);
        fireEvent.click(entree);
        expect(onMaintenu).toHaveBeenCalledOnce();
        expect(onClicCourt).not.toHaveBeenCalled();
    });

    it('ne valide pas si on relâche trop tôt et demande confirmation', () => {
        const entree = afficher();
        fireEvent.pointerDown(entree, { button: 0 });
        attendre(DUREE_MAINTIEN / 2);
        fireEvent.pointerUp(entree);
        fireEvent.click(entree);
        attendre(DUREE_MAINTIEN * 2);
        expect(onMaintenu).not.toHaveBeenCalled();
        expect(onClicCourt).toHaveBeenCalledOnce();
    });

    it('annule si le pointeur quitte l’entrée', () => {
        const entree = afficher();
        fireEvent.pointerDown(entree, { button: 0 });
        fireEvent.pointerLeave(entree);
        attendre(DUREE_MAINTIEN * 2);
        expect(onMaintenu).not.toHaveBeenCalled();
    });

    it('reste utilisable au clavier, par la confirmation', () => {
        const entree = afficher();
        fireEvent.keyDown(entree, { key: 'Enter' });
        expect(onClicCourt).toHaveBeenCalledOnce();
        expect(onMaintenu).not.toHaveBeenCalled();
    });
});
