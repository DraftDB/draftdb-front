import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Hand } from 'lucide-react';
import { Button } from '@/components/button/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { toast } from '@/components/toast/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useTempsReel } from '@/hooks/use-temps-reel';
import {
    accepterDemande,
    annulerDemande,
    demanderMain,
    descriptionErreurMain,
    libererMain,
    refuserDemande,
} from '@/lib/api/main-api';
import { cn } from '@/lib/utils';

/** Qui a la main, et de quoi la demander, la donner ou la rendre (CU 2.6, 2.7). */
export const PriseDeMain: React.FC = () => {
    const { t } = useTranslation();
    const { compte } = useAuth();
    const { diagramId } = useChartDB();
    const { etat, personnes, main } = useTempsReel();
    const [enCours, setEnCours] = useState(false);
    // Le ref est synchrone : un double clic n'envoie qu'une requête.
    const enCoursRef = useRef(false);

    const moi = personnes.find(({ id }) => id === compte?.id);
    if (!main || !moi) {
        return null;
    }
    const { detenteur } = main;
    if (!detenteur && !moi.estConcepteur && !moi.estResponsable) {
        return null;
    }

    const cas = !detenteur
        ? 'libre'
        : detenteur.id === moi.id
          ? 'moi'
          : 'autre';
    const libelle =
        cas === 'autre'
            ? t('prise_de_main.etats.autre', { login: detenteur?.login })
            : t(`prise_de_main.etats.${cas}`);
    const demandes = moi.estResponsable
        ? main.demandes.filter(({ id }) => id !== moi.id)
        : [];
    const enAttente =
        !moi.estResponsable && main.demandes.some(({ id }) => id === moi.id);
    const bloque = enCours || etat !== 'en_direct';

    // L'état affiché change à l'annonce du serveur, pas à la réponse.
    const lancer = async (action: () => Promise<void>) => {
        if (enCoursRef.current) {
            return;
        }
        enCoursRef.current = true;
        setEnCours(true);
        try {
            await action();
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('prise_de_main.erreurs.title'),
                description: t(descriptionErreurMain(error)),
            });
        } finally {
            enCoursRef.current = false;
            setEnCours(false);
        }
    };

    return (
        <>
            <span role="status" className="sr-only">
                {libelle}
            </span>
            <Popover>
                <PopoverTrigger
                    className={cn(
                        'flex min-w-0 shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        cas === 'moi' &&
                            'bg-marque text-marque-texte hover:bg-marque-vif',
                        cas === 'autre' && 'bg-secondary text-foreground'
                    )}
                    aria-label={
                        demandes.length > 0
                            ? `${libelle}, ${t(
                                  'prise_de_main.demandes_en_attente',
                                  { count: demandes.length }
                              )}`
                            : libelle
                    }
                >
                    <Hand className="size-3.5 shrink-0" />
                    {/* Fenêtre étroite : l'icône seule, pour garder le nom du projet. */}
                    <span className="hidden max-w-36 truncate xl:inline">
                        {libelle}
                    </span>
                    {demandes.length > 0 ? (
                        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-medium text-black">
                            {demandes.length}
                        </span>
                    ) : null}
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="grid gap-3"
                    aria-label={libelle}
                >
                    <div className="grid gap-1">
                        <p className="break-words text-sm font-medium">
                            {libelle}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {t(`prise_de_main.aide.${cas}`)}
                        </p>
                        {enAttente ? (
                            <p className="text-xs">
                                {t('prise_de_main.attente')}
                            </p>
                        ) : null}
                    </div>
                    {demandes.length > 0 ? (
                        <div className="grid gap-2">
                            <p className="text-xs font-medium">
                                {t('prise_de_main.demandes')}
                            </p>
                            <ul className="grid max-h-60 gap-2 overflow-y-auto">
                                {demandes.map(({ login, idPrise }) => (
                                    <li
                                        key={idPrise}
                                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                                    >
                                        <span className="min-w-0 break-all">
                                            {login}
                                        </span>
                                        <span className="flex gap-1">
                                            <Button
                                                size="sm"
                                                disabled={bloque}
                                                aria-label={t(
                                                    'prise_de_main.accepter_de',
                                                    { login }
                                                )}
                                                onClick={() =>
                                                    lancer(() =>
                                                        accepterDemande(
                                                            diagramId,
                                                            idPrise
                                                        )
                                                    )
                                                }
                                            >
                                                {t('prise_de_main.accepter')}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={bloque}
                                                aria-label={t(
                                                    'prise_de_main.refuser_de',
                                                    { login }
                                                )}
                                                onClick={() =>
                                                    lancer(() =>
                                                        refuserDemande(
                                                            diagramId,
                                                            idPrise
                                                        )
                                                    )
                                                }
                                            >
                                                {t('prise_de_main.refuser')}
                                            </Button>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    {enAttente ? (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={bloque}
                            onClick={() =>
                                lancer(() => annulerDemande(diagramId))
                            }
                        >
                            {t('prise_de_main.annuler')}
                        </Button>
                    ) : null}
                    {cas !== 'moi' && moi.estConcepteur && !enAttente ? (
                        <Button
                            size="sm"
                            disabled={bloque}
                            onClick={() =>
                                lancer(() => demanderMain(diagramId))
                            }
                        >
                            {moi.estResponsable
                                ? t('prise_de_main.prendre')
                                : t('prise_de_main.demander')}
                        </Button>
                    ) : null}
                    {cas === 'moi' ||
                    (cas === 'autre' && moi.estResponsable) ? (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={bloque}
                            onClick={() => lancer(() => libererMain(diagramId))}
                        >
                            {cas === 'moi'
                                ? t('prise_de_main.rendre')
                                : t('prise_de_main.retirer')}
                        </Button>
                    ) : null}
                </PopoverContent>
            </Popover>
        </>
    );
};
