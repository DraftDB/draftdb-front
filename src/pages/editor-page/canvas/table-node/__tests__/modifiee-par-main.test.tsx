import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ schemaEnPause: false }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ schemaEnPause: mocks.schemaEnPause }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, valeurs?: object) =>
            `${key} ${JSON.stringify(valeurs)}`,
    }),
}));

import {
    collaborationContext,
    collaborationNeutre,
} from '@/context/collaboration-context/collaboration-context';
import { HorsCollaboration } from '@/context/collaboration-context/hors-collaboration';
import {
    tempsReelContext,
    tempsReelInitialValue,
} from '@/context/temps-reel-context/temps-reel-context';
import { creerMagasin } from '@/lib/temps-reel/ephemeres';
import { ModifieeParMain } from '../modifiee-par-main';

const TEXTE = 'prise_de_main.modifiee_par {"login":"zoe"}';
const ZOE = { id: 'u2', login: 'zoe' };

const afficher = (enfant = <ModifieeParMain idTable="t1" />) => {
    const modifiees = creerMagasin<ReadonlySet<string>>(new Set());
    render(
        <tempsReelContext.Provider
            value={{
                ...tempsReelInitialValue,
                main: { detenteur: ZOE, demandes: [] },
            }}
        >
            <collaborationContext.Provider
                value={{ ...collaborationNeutre, modifiees }}
            >
                {enfant}
            </collaborationContext.Provider>
        </tempsReelContext.Provider>
    );
    return (tables: string[]) => act(() => modifiees.ecrire(new Set(tables)));
};

beforeEach(() => {
    mocks.schemaEnPause = false;
});

describe('ModifieeParMain', () => {
    it('montre la table modifiée, jusqu’à la fin de la main', () => {
        const modifier = afficher();
        modifier(['t2']);
        expect(screen.queryByText(TEXTE)).toBeNull();
        modifier(['t2', 't1']);
        expect(screen.getByText(TEXTE)).toBeInTheDocument();
        modifier([]);
        expect(screen.queryByText(TEXTE)).toBeNull();
    });

    it('rien sur un schéma en pause', () => {
        mocks.schemaEnPause = true;
        afficher()(['t1']);
        expect(screen.queryByText(TEXTE)).toBeNull();
    });

    it('rien sur une version figée', () => {
        afficher(
            <HorsCollaboration>
                <ModifieeParMain idTable="t1" />
            </HorsCollaboration>
        )(['t1']);
        expect(screen.queryByText(TEXTE)).toBeNull();
    });
});
