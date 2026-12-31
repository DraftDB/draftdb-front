import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
    demanderMain: vi.fn(),
    annulerDemande: vi.fn(),
    accepterDemande: vi.fn(),
    refuserDemande: vi.fn(),
    libererMain: vi.fn(),
    toast: vi.fn(),
}));
vi.mock('@/lib/api/main-api', () => ({
    demanderMain: mocks.demanderMain,
    annulerDemande: mocks.annulerDemande,
    accepterDemande: mocks.accepterDemande,
    refuserDemande: mocks.refuserDemande,
    libererMain: mocks.libererMain,
    descriptionErreurMain: () => 'erreur',
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('@/hooks/use-auth', () => ({
    useAuth: () => ({ compte: { id: 'u1', login: 'alice' } }),
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'p' }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, valeurs?: Record<string, unknown>) =>
            (valeurs
                ? `${key} [${Object.values(valeurs).join(' | ')}]`
                : key
            ).replace('prise_de_main.', ''),
    }),
}));

import { tempsReelContext } from '@/context/temps-reel-context/temps-reel-context';
import type { TempsReelContext } from '@/context/temps-reel-context/temps-reel-context';
import type { EtatMain } from '@/lib/temps-reel/messages';
import { PriseDeMain } from '../prise-de-main';

const ALICE = { id: 'u1', login: 'alice' };
const ZOE = { id: 'u2', login: 'zoe' };
const LIBRE: EtatMain = { detenteur: null, demandes: [] };
const CONCEPTEUR = {
    estConcepteur: true,
    estRelecteur: false,
    estResponsable: false,
};
const RESPONSABLE = { ...CONCEPTEUR, estResponsable: true };
const RELECTEUR = { ...CONCEPTEUR, estConcepteur: false, estRelecteur: true };

const rendre = (
    main: EtatMain | null,
    roles = CONCEPTEUR,
    etat: TempsReelContext['etat'] = 'en_direct'
) =>
    render(
        <tempsReelContext.Provider
            value={{
                etat,
                personnes: [{ ...ALICE, ...roles }],
                versionParticipants: 0,
                revisionVersions: 0,
                main,
            }}
        >
            <PriseDeMain />
        </tempsReelContext.Provider>
    );
const ouvrir = async (...args: Parameters<typeof rendre>) => {
    rendre(...args);
    await userEvent.click(screen.getByRole('button'));
    return within(screen.getByRole('dialog'));
};
const actions = (bulle: Awaited<ReturnType<typeof ouvrir>>) =>
    bulle.queryAllByRole('button').map((bouton) => bouton.textContent);

beforeEach(() => {
    vi.resetAllMocks();
});

describe('PriseDeMain', () => {
    it.each([
        ['serveur sans prise de main', null, CONCEPTEUR],
        ['relecteur, main libre : rien à faire', LIBRE, RELECTEUR],
    ])('%s : rien', (_cas, main, roles) => {
        expect(rendre(main, roles).container).toBeEmptyDOMElement();
    });

    it.each([
        ['libre', LIBRE, 'etats.libre'],
        ['à moi', { ...LIBRE, detenteur: ALICE }, 'etats.moi'],
        ['à un autre', { ...LIBRE, detenteur: ZOE }, 'etats.autre [zoe]'],
    ])('le bouton dit qui a la main : %s', (_cas, main, nom) => {
        rendre(main);
        expect(screen.getByRole('button', { name: nom })).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent(nom);
    });

    const maDemande = {
        detenteur: ZOE,
        demandes: [{ ...ALICE, idPrise: 'd' }],
    };
    it.each([
        ['concepteur, libre', LIBRE, CONCEPTEUR, ['demander']],
        ['responsable, libre', LIBRE, RESPONSABLE, ['prendre']],
        ['à moi', { ...LIBRE, detenteur: ALICE }, CONCEPTEUR, ['rendre']],
        [
            'concepteur, à un autre',
            { ...LIBRE, detenteur: ZOE },
            CONCEPTEUR,
            ['demander'],
        ],
        [
            'responsable, à un autre',
            { ...LIBRE, detenteur: ZOE },
            RESPONSABLE,
            ['prendre', 'retirer'],
        ],
        ['relecteur, à un autre', { ...LIBRE, detenteur: ZOE }, RELECTEUR, []],
        ['demande envoyée', maDemande, CONCEPTEUR, ['annuler']],
    ])('actions : %s', async (_cas, main, roles, attendues) => {
        expect(actions(await ouvrir(main, roles))).toEqual(attendues);
    });

    it.each([
        ['demander', LIBRE, CONCEPTEUR, mocks.demanderMain],
        ['annuler', maDemande, CONCEPTEUR, mocks.annulerDemande],
        [
            'rendre',
            { ...LIBRE, detenteur: ALICE },
            CONCEPTEUR,
            mocks.libererMain,
        ],
        [
            'retirer',
            { ...LIBRE, detenteur: ZOE },
            RESPONSABLE,
            mocks.libererMain,
        ],
    ])('« %s » appelle le serveur', async (nom, main, roles, appel) => {
        const bulle = await ouvrir(main, roles);
        await userEvent.click(bulle.getByRole('button', { name: nom }));
        expect(appel.mock.calls).toEqual([['p']]);
    });

    const demandes: EtatMain = {
        detenteur: null,
        demandes: [
            { ...ZOE, idPrise: 'd1' },
            { id: 'u3', login: 'bob', idPrise: 'd2' },
        ],
    };
    it('le responsable voit les demandes et y répond', async () => {
        const bulle = await ouvrir(demandes, RESPONSABLE);
        expect(
            screen.getByRole('button', {
                name: 'etats.libre, demandes_en_attente [2]',
                hidden: true,
            })
        ).toHaveTextContent('2');
        await userEvent.click(
            bulle.getByRole('button', { name: 'accepter_de [zoe]' })
        );
        expect(mocks.accepterDemande.mock.calls).toEqual([['p', 'd1']]);
        await userEvent.click(
            bulle.getByRole('button', { name: 'refuser_de [bob]' })
        );
        expect(mocks.refuserDemande.mock.calls).toEqual([['p', 'd2']]);
    });

    it('les demandes ne sont pas montrées aux autres', async () => {
        const bulle = await ouvrir(demandes);
        expect(bulle.queryByText('zoe')).not.toBeInTheDocument();
    });

    it('double clic : un seul envoi', async () => {
        mocks.demanderMain.mockReturnValue(new Promise(() => {}));
        const bulle = await ouvrir(LIBRE);
        await userEvent.dblClick(bulle.getByRole('button'));
        expect(mocks.demanderMain).toHaveBeenCalledTimes(1);
    });

    it('échec : dit, et l’action reste possible', async () => {
        mocks.demanderMain.mockRejectedValue(new Error('x'));
        const bulle = await ouvrir(LIBRE);
        await userEvent.click(bulle.getByRole('button'));
        await waitFor(() =>
            expect(mocks.toast.mock.calls).toEqual([
                [
                    {
                        variant: 'destructive',
                        title: 'erreurs.title',
                        description: 'erreur',
                    },
                ],
            ])
        );
        expect(bulle.getByRole('button')).toBeEnabled();
    });

    it('connexion coupée : l’état reste affiché, sans action', async () => {
        const bulle = await ouvrir(
            { ...LIBRE, detenteur: ZOE },
            RESPONSABLE,
            'reconnexion'
        );
        bulle
            .getAllByRole('button')
            .forEach((bouton) => expect(bouton).toBeDisabled());
    });
});
