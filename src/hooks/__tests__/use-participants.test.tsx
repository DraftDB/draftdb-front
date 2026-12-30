import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/http-client';
import {
    listerParticipants,
    modifierRoles,
    retirerParticipant,
    transmettreResponsable,
} from '@/lib/api/participants-api';
import type * as ParticipantsApi from '@/lib/api/participants-api';
import type { Participant } from '@/lib/api/participants-api';
import { useParticipants } from '../use-participants';
import type {
    ActionParticipantOutcome,
    EtatParticipants,
} from '../use-participants';

vi.mock('@/lib/api/participants-api', async (importOriginal) => ({
    ...(await importOriginal<typeof ParticipantsApi>()),
    listerParticipants: vi.fn(),
    modifierRoles: vi.fn(),
    retirerParticipant: vi.fn(),
    transmettreResponsable: vi.fn(),
}));

const lister = vi.mocked(listerParticipants);

const participant = (id: string): Participant => ({
    id,
    login: `login-${id}`,
    estConcepteur: true,
    estRelecteur: false,
    estResponsable: id === 'u1',
});
const LISTE_1 = [participant('u1'), participant('u2')];
const LISTE_2 = [participant('u1')];
const ROLES = { estConcepteur: false, estRelecteur: true };

const CHARGEMENT: EtatParticipants = { statut: 'chargement' };
const pret = (participants: Participant[]): EtatParticipants => ({
    statut: 'pret',
    participants,
});

/** Promesse résolue à la main, pour choisir l'ordre des réponses. */
const differe = <T,>() => {
    let resolve!: (valeur: T) => void;
    let reject!: (raison: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const signalDeLecture = (appel: number): AbortSignal =>
    lister.mock.calls[appel][1]!.signal!;

interface Props {
    projectId: string;
    actif: boolean;
    version?: number;
}

const monter = (
    initialProps: Props = { projectId: 'p1', actif: true },
    wrapper?: React.ComponentType<{ children: React.ReactNode }>
) => {
    /** Tous les rendus, pour repérer un état affiché même un instant. */
    const rendus: { projectId: string; etat: EtatParticipants }[] = [];
    const rendu = renderHook(
        ({ projectId, actif, version }: Props) => {
            const valeur = useParticipants(projectId, actif, version);
            rendus.push({ projectId, etat: valeur.etat });
            return valeur;
        },
        { initialProps, wrapper }
    );
    return { ...rendu, rendus };
};

const monterPret = async () => {
    lister.mockResolvedValueOnce(LISTE_1);
    const rendu = monter();
    await waitFor(() =>
        expect(rendu.result.current.etat).toEqual(pret(LISTE_1))
    );
    return rendu;
};

describe('useParticipants', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(modifierRoles).mockResolvedValue();
        vi.mocked(retirerParticipant).mockResolvedValue();
        vi.mocked(transmettreResponsable).mockResolvedValue();
    });

    describe('lecture', () => {
        it('annonce du serveur : la liste est relue, sans repasser par « chargement »', async () => {
            const { result, rerender, rendus } = await monterPret();
            const debut = rendus.length;
            lister.mockResolvedValueOnce(LISTE_2);
            rerender({ projectId: 'p1', actif: true, version: 1 });
            await waitFor(() =>
                expect(result.current.etat).toEqual(pret(LISTE_2))
            );
            expect(lister).toHaveBeenCalledTimes(2);
            expect(
                rendus.slice(debut).map(({ etat }) => etat.statut)
            ).not.toContain('chargement');
        });

        it('annonce pendant que la boîte est fermée : une seule lecture, à l’ouverture', async () => {
            lister.mockResolvedValue(LISTE_1);
            const { result, rerender } = monter({
                projectId: 'p1',
                actif: false,
                version: 0,
            });
            rerender({ projectId: 'p1', actif: false, version: 1 });
            expect(lister).not.toHaveBeenCalled();
            rerender({ projectId: 'p1', actif: true, version: 2 });
            await waitFor(() =>
                expect(result.current.etat).toEqual(pret(LISTE_1))
            );
            expect(lister).toHaveBeenCalledTimes(1);
        });

        it('annonce pendant une écriture : la dernière liste lue gagne', async () => {
            const { result, rerender } = await monterPret();
            const ecriture = differe<void>();
            const lectureAnnonce = differe<Participant[]>();
            vi.mocked(modifierRoles).mockReturnValueOnce(ecriture.promise);
            lister.mockReturnValueOnce(lectureAnnonce.promise);
            let fin!: Promise<ActionParticipantOutcome>;
            act(() => {
                fin = result.current.modifierRoles('u2', ROLES);
            });
            rerender({ projectId: 'p1', actif: true, version: 1 });
            expect(lister).toHaveBeenCalledTimes(2);

            lister.mockResolvedValueOnce(LISTE_2);
            await act(async () => {
                ecriture.resolve();
                await fin;
            });
            await act(async () => lectureAnnonce.resolve(LISTE_1));
            expect(result.current.etat).toEqual(pret(LISTE_2));
            expect(result.current.isPending).toBe(false);
        });

        it("n'appelle rien tant que la boîte est fermée, puis charge", async () => {
            lister.mockResolvedValue(LISTE_1);
            const { result, rerender } = monter({
                projectId: 'p1',
                actif: false,
            });
            await act(() => result.current.recharger());
            expect(lister).not.toHaveBeenCalled();

            rerender({ projectId: 'p1', actif: true });
            expect(result.current.etat).toEqual(CHARGEMENT);
            await waitFor(() =>
                expect(result.current.etat).toEqual(pret(LISTE_1))
            );
            expect(lister).toHaveBeenCalledTimes(1);
            expect(lister.mock.calls[0][0]).toBe('p1');
            expect(result.current.isPending).toBe(false);
        });

        it("après une erreur, recharger repasse par le chargement jusqu'à la liste", async () => {
            lister.mockRejectedValueOnce(
                new ApiError({ status: 500, message: 'Erreur' })
            );
            const { result } = monter();
            await waitFor(() =>
                expect(result.current.etat).toMatchObject({
                    statut: 'erreur',
                    error: { kind: 'unknown' },
                })
            );

            const relecture = differe<Participant[]>();
            lister.mockReturnValueOnce(relecture.promise);
            let fin!: Promise<void>;
            act(() => {
                fin = result.current.recharger();
            });
            expect(result.current.etat).toEqual(CHARGEMENT);

            await act(async () => {
                relecture.resolve(LISTE_1);
                await fin;
            });
            expect(result.current.etat).toEqual(pret(LISTE_1));
        });

        it('garde la liste précédente pendant une relecture', async () => {
            const { result } = await monterPret();
            const relecture = differe<Participant[]>();
            lister.mockReturnValueOnce(relecture.promise);
            let fin!: Promise<void>;
            act(() => {
                fin = result.current.recharger();
            });
            expect(result.current.etat).toEqual(pret(LISTE_1));
            // Une simple relecture n'est pas une écriture.
            expect(result.current.isPending).toBe(false);

            await act(async () => {
                relecture.resolve(LISTE_2);
                await fin;
            });
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it('une nouvelle lecture annule la précédente, même si celle-ci répond après', async () => {
            const ancienne = differe<Participant[]>();
            lister.mockReturnValueOnce(ancienne.promise);
            const { result } = monter();
            lister.mockResolvedValueOnce(LISTE_2);
            await act(() => result.current.recharger());
            expect(signalDeLecture(0).aborted).toBe(true);
            expect(signalDeLecture(1).aborted).toBe(false);

            await act(async () => ancienne.resolve(LISTE_1));
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });
    });

    describe('fermeture et changement de projet', () => {
        it('fermeture puis réouverture : la première réponse est ignorée', async () => {
            const premiere = differe<Participant[]>();
            const seconde = differe<Participant[]>();
            lister
                .mockReturnValueOnce(premiere.promise)
                .mockReturnValueOnce(seconde.promise);
            const { result, rerender } = monter();
            rerender({ projectId: 'p1', actif: false });
            expect(signalDeLecture(0).aborted).toBe(true);
            rerender({ projectId: 'p1', actif: true });

            await act(async () => premiere.resolve(LISTE_1));
            expect(result.current.etat).toEqual(CHARGEMENT);
            await act(async () => seconde.resolve(LISTE_2));
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it("l'échec d'une lecture annulée ne s'affiche pas", async () => {
            const premiere = differe<Participant[]>();
            lister
                .mockReturnValueOnce(premiere.promise)
                .mockReturnValueOnce(new Promise(() => {}));
            const { result, rerender } = monter();
            rerender({ projectId: 'p1', actif: false });
            rerender({ projectId: 'p1', actif: true });
            await act(async () =>
                premiere.reject(new ApiError({ status: 0, message: 'Annulé' }))
            );
            expect(result.current.etat).toEqual(CHARGEMENT);
        });

        it("à la réouverture, l'ancienne liste ne réapparaît à aucun rendu", async () => {
            const { rerender, rendus } = await monterPret();
            lister.mockReturnValueOnce(new Promise(() => {}));
            rerender({ projectId: 'p1', actif: false });
            rendus.length = 0;
            rerender({ projectId: 'p1', actif: true });
            expect(rendus.length).toBeGreaterThan(0);
            expect(rendus.map(({ etat }) => etat.statut)).not.toContain('pret');
        });

        it('à la fermeture, la liste reste affichée le temps du fondu', async () => {
            const { result, rerender } = await monterPret();
            rerender({ projectId: 'p1', actif: false });
            expect(result.current.etat).toEqual(pret(LISTE_1));
        });

        it("au changement de projet, l'ancienne liste ne s'affiche à aucun rendu", async () => {
            const { result, rerender, rendus } = await monterPret();
            const lectureP2 = differe<Participant[]>();
            lister.mockReturnValueOnce(lectureP2.promise);
            rerender({ projectId: 'p2', actif: true });

            const rendusP2 = rendus.filter((r) => r.projectId === 'p2');
            expect(rendusP2.length).toBeGreaterThan(0);
            expect(rendusP2.map(({ etat }) => etat.statut)).not.toContain(
                'pret'
            );
            expect(lister.mock.calls[1][0]).toBe('p2');

            await act(async () => lectureP2.resolve(LISTE_2));
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it("une réponse de l'ancien projet est ignorée", async () => {
            const lectureP1 = differe<Participant[]>();
            lister
                .mockReturnValueOnce(lectureP1.promise)
                .mockResolvedValueOnce(LISTE_2);
            const { result, rerender } = monter();
            rerender({ projectId: 'p2', actif: true });
            expect(signalDeLecture(0).aborted).toBe(true);
            await act(async () => lectureP1.resolve(LISTE_1));
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it('le démontage annule la lecture en cours', () => {
            lister.mockReturnValueOnce(new Promise(() => {}));
            const { unmount } = monter();
            unmount();
            expect(signalDeLecture(0).aborted).toBe(true);
        });

        it('StrictMode : la lecture du premier effet est annulée, la seconde aboutit', async () => {
            lister.mockResolvedValue(LISTE_1);
            const { result } = monter(undefined, React.StrictMode);
            await waitFor(() =>
                expect(result.current.etat).toEqual(pret(LISTE_1))
            );
            expect(lister).toHaveBeenCalledTimes(2);
            expect(signalDeLecture(0).aborted).toBe(true);
            expect(signalDeLecture(1).aborted).toBe(false);

            await act(() => result.current.retirer('u2'));
            expect(result.current.isPending).toBe(false);
        });
    });

    describe('écritures', () => {
        type Hook = ReturnType<typeof useParticipants>;

        it.each([
            {
                nom: 'modifierRoles',
                lancer: (hook: Hook) => hook.modifierRoles('u2', ROLES),
                appel: modifierRoles,
                args: ['p1', 'u2', ROLES],
            },
            {
                nom: 'retirer',
                lancer: (hook: Hook) => hook.retirer('u2'),
                appel: retirerParticipant,
                args: ['p1', 'u2'],
            },
            {
                nom: 'transmettre',
                lancer: (hook: Hook) => hook.transmettre('u2'),
                appel: transmettreResponsable,
                args: ['p1', 'u2'],
            },
        ])(
            '$nom : envoie, puis relit la liste une fois',
            async ({ lancer, appel, args }) => {
                const { result } = await monterPret();
                lister.mockResolvedValueOnce(LISTE_2);
                let outcome: ActionParticipantOutcome | undefined;
                await act(async () => {
                    outcome = await lancer(result.current);
                });
                expect(outcome).toEqual({ status: 'done' });
                expect(vi.mocked(appel).mock.calls).toEqual([args]);
                expect(lister).toHaveBeenCalledTimes(2);
                expect(result.current.etat).toEqual(pret(LISTE_2));
            }
        );

        it('refus 403 : échec rendu, et liste relue quand même', async () => {
            const { result } = await monterPret();
            vi.mocked(modifierRoles).mockRejectedValueOnce(
                new ApiError({ status: 403, message: 'Interdit' })
            );
            lister.mockResolvedValueOnce(LISTE_2);
            let outcome: ActionParticipantOutcome | undefined;
            await act(async () => {
                outcome = await result.current.modifierRoles('u2', ROLES);
            });
            expect(outcome).toMatchObject({
                status: 'failed',
                error: { kind: 'forbidden' },
            });
            expect(lister).toHaveBeenCalledTimes(2);
            expect(result.current.etat).toEqual(pret(LISTE_2));
            expect(result.current.isPending).toBe(false);
        });

        it('écriture réussie, relecture en échec : `done` et état `erreur`', async () => {
            const { result } = await monterPret();
            lister.mockRejectedValueOnce(
                new ApiError({ status: 0, message: 'Réseau' })
            );
            let outcome: ActionParticipantOutcome | undefined;
            await act(async () => {
                outcome = await result.current.retirer('u2');
            });
            expect(outcome).toEqual({ status: 'done' });
            expect(result.current.etat).toMatchObject({
                statut: 'erreur',
                error: { kind: 'network' },
            });
        });

        it('deux écritures ensemble : la seconde est `busy`, une seule part', async () => {
            const { result } = await monterPret();
            lister.mockResolvedValue(LISTE_2);
            let outcomes: ActionParticipantOutcome[] = [];
            await act(async () => {
                outcomes = await Promise.all([
                    result.current.modifierRoles('u2', ROLES),
                    result.current.retirer('u2'),
                ]);
            });
            expect(outcomes).toEqual([{ status: 'done' }, { status: 'busy' }]);
            expect(modifierRoles).toHaveBeenCalledTimes(1);
            expect(retirerParticipant).not.toHaveBeenCalled();
        });

        it("isPending, le verrou et la promesse tiennent jusqu'à la fin de la relecture", async () => {
            const { result } = await monterPret();
            const ecriture = differe<void>();
            const relecture = differe<Participant[]>();
            vi.mocked(retirerParticipant).mockReturnValueOnce(ecriture.promise);
            lister.mockReturnValueOnce(relecture.promise);
            const fini = vi.fn();
            act(() => {
                void result.current.retirer('u2').then(fini);
            });
            expect(result.current.isPending).toBe(true);
            expect(lister).toHaveBeenCalledTimes(1);

            await act(async () => ecriture.resolve());
            expect(lister).toHaveBeenCalledTimes(2);
            expect(result.current.isPending).toBe(true);
            expect(result.current.etat).toEqual(pret(LISTE_1));
            expect(fini).not.toHaveBeenCalled();
            await act(async () => {
                expect(await result.current.transmettre('u2')).toEqual({
                    status: 'busy',
                });
            });

            await act(async () => relecture.resolve(LISTE_2));
            expect(fini).toHaveBeenCalledWith({ status: 'done' });
            expect(result.current.isPending).toBe(false);
            await act(async () => {
                expect(await result.current.transmettre('u2')).toEqual({
                    status: 'done',
                });
            });
        });

        it("relecture remplacée par recharger : l'écriture attend la nouvelle liste", async () => {
            const { result } = await monterPret();
            const relecture = differe<Participant[]>();
            const remplacante = differe<Participant[]>();
            lister
                .mockReturnValueOnce(relecture.promise)
                .mockReturnValueOnce(remplacante.promise);
            await act(async () => {
                void result.current.retirer('u2');
            });
            await act(async () => {
                void result.current.recharger();
                relecture.reject(
                    new ApiError({ status: 0, message: 'Annulé' })
                );
            });
            expect(result.current.isPending).toBe(true);

            await act(async () => remplacante.resolve(LISTE_2));
            expect(result.current.isPending).toBe(false);
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it("boîte fermée pendant l'écriture : aucune relecture", async () => {
            const { result, rerender } = await monterPret();
            const ecriture = differe<void>();
            vi.mocked(retirerParticipant).mockReturnValueOnce(ecriture.promise);
            const fini = vi.fn();
            act(() => {
                void result.current.retirer('u2').then(fini);
            });
            rerender({ projectId: 'p1', actif: false });
            await act(async () => ecriture.resolve());
            expect(fini).toHaveBeenCalledWith({ status: 'done' });
            expect(lister).toHaveBeenCalledTimes(1);
            expect(result.current.etat).toEqual(pret(LISTE_1));
            expect(result.current.isPending).toBe(false);
        });

        it("boîte rouverte pendant l'écriture : la liste est relue après elle", async () => {
            const { result, rerender } = await monterPret();
            const ecriture = differe<void>();
            vi.mocked(retirerParticipant).mockReturnValueOnce(ecriture.promise);
            act(() => {
                void result.current.retirer('u2');
            });
            rerender({ projectId: 'p1', actif: false });
            // Lue avant la fin de l'écriture : peut être périmée.
            lister.mockResolvedValueOnce(LISTE_1);
            rerender({ projectId: 'p1', actif: true });
            lister.mockResolvedValueOnce(LISTE_2);
            await act(async () => ecriture.resolve());
            expect(lister).toHaveBeenCalledTimes(3);
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it("projet changé pendant l'écriture : l'ancien projet n'est pas relu", async () => {
            const { result, rerender } = await monterPret();
            const ecriture = differe<void>();
            vi.mocked(retirerParticipant).mockReturnValueOnce(ecriture.promise);
            act(() => {
                void result.current.retirer('u2');
            });
            lister.mockResolvedValueOnce(LISTE_2);
            rerender({ projectId: 'p2', actif: true });
            await act(async () => ecriture.resolve());
            expect(lister.mock.calls.map(([id]) => id)).toEqual(['p1', 'p2']);
            expect(signalDeLecture(1).aborted).toBe(false);
            expect(result.current.etat).toEqual(pret(LISTE_2));
        });

        it("démontage pendant l'écriture : elle aboutit sans relecture", async () => {
            const { result, unmount } = await monterPret();
            const ecriture = differe<void>();
            vi.mocked(retirerParticipant).mockReturnValueOnce(ecriture.promise);
            let fin!: Promise<ActionParticipantOutcome>;
            act(() => {
                fin = result.current.retirer('u2');
            });
            unmount();
            ecriture.resolve();
            expect(await fin).toEqual({ status: 'done' });
            expect(lister).toHaveBeenCalledTimes(1);
        });
    });
});
