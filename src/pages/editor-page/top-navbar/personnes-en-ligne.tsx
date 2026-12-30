import React from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarFallback } from '@/components/avatar/avatar';
import { Badge } from '@/components/badge/badge';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useTempsReel } from '@/hooks/use-temps-reel';
import type { Participant } from '@/lib/api/participants-api';
import { cn } from '@/lib/utils';

const PASTILLES_MAX = 3;

const ROLES = [
    { champ: 'estResponsable', role: 'responsable' },
    { champ: 'estConcepteur', role: 'concepteur' },
    { champ: 'estRelecteur', role: 'relecteur' },
] as const;

/** `Array.from` : ne coupe pas un caractère codé sur deux unités. */
const initiales = (login: string) =>
    Array.from(login).slice(0, 2).join('').toUpperCase();

const Pastille: React.FC<React.PropsWithChildren> = ({ children }) => (
    <Avatar className="size-6 border-2 border-papier md:size-7">
        <AvatarFallback className="text-[10px] font-medium">
            {children}
        </AvatarFallback>
    </Avatar>
);

const LignePersonne: React.FC<{ personne: Participant; estMoi: boolean }> = ({
    personne,
    estMoi,
}) => {
    const { t } = useTranslation();
    return (
        <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="min-w-0 break-all">
                {personne.login}
                {estMoi ? (
                    <span className="text-muted-foreground">
                        {' '}
                        {t('participants_dialog.vous')}
                    </span>
                ) : null}
            </span>
            <span className="flex flex-wrap gap-1">
                {ROLES.filter(({ champ }) => personne[champ]).map(
                    ({ role }) => (
                        <Badge key={role} variant="secondary">
                            {t(`projets_page.roles.${role}`)}
                        </Badge>
                    )
                )}
            </span>
        </li>
    );
};

/** Qui est en ligne sur le projet, et l'état du temps réel (EX-02). */
export const PersonnesEnLigne: React.FC = () => {
    const { t } = useTranslation();
    const { compte } = useAuth();
    const { etat, personnes } = useTempsReel();
    const { schemaEnPause } = useChartDB();

    if (etat === 'inactif') {
        return null;
    }

    const connecte = etat === 'en_direct';
    const enDirect = connecte && !schemaEnPause;
    const libelleEtat = t(
        connecte && schemaEnPause
            ? 'temps_reel.etats.en_pause'
            : `temps_reel.etats.${etat}`
    );
    const enPlus = personnes.length - PASTILLES_MAX;

    return (
        <>
            <span role="status" className="sr-only">
                {libelleEtat}
            </span>
            <Popover>
                <PopoverTrigger
                    className="flex shrink-0 items-center gap-2 rounded-full px-1 py-0.5 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={
                        personnes.length > 0
                            ? t('temps_reel.bouton', {
                                  logins: personnes
                                      .map(({ login }) => login)
                                      .join(', '),
                                  etat: libelleEtat,
                              })
                            : libelleEtat
                    }
                >
                    <span
                        className={cn(
                            'flex -space-x-2',
                            // Liste d'avant la coupure : peut-être périmée.
                            !connecte && 'opacity-50'
                        )}
                    >
                        {personnes
                            .slice(0, PASTILLES_MAX)
                            .map(({ id, login }) => (
                                <Pastille key={id}>{initiales(login)}</Pastille>
                            ))}
                        {enPlus > 0 ? <Pastille>+{enPlus}</Pastille> : null}
                    </span>
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <span
                            className={cn(
                                'size-2 rounded-full',
                                enDirect
                                    ? 'bg-green-600 dark:bg-green-500'
                                    : 'bg-amber-500'
                            )}
                        />
                        <span
                            className={cn(
                                'hidden',
                                enDirect ? 'xl:inline' : 'sm:inline'
                            )}
                        >
                            {libelleEtat}
                        </span>
                    </span>
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="grid gap-3"
                    aria-label={t('temps_reel.en_ligne')}
                >
                    <p className="text-sm font-medium">
                        {t('temps_reel.en_ligne')}
                    </p>
                    {schemaEnPause ? (
                        <p className="text-xs text-muted-foreground">
                            {t('temps_reel.schema_en_pause.description')}
                        </p>
                    ) : null}
                    {connecte ? null : (
                        <p className="text-xs text-muted-foreground">
                            {personnes.length > 0
                                ? t('temps_reel.interrompu')
                                : libelleEtat}
                        </p>
                    )}
                    <ul className="grid max-h-60 gap-2 overflow-y-auto">
                        {personnes.map((personne) => (
                            <LignePersonne
                                key={personne.id}
                                personne={personne}
                                estMoi={personne.id === compte?.id}
                            />
                        ))}
                    </ul>
                </PopoverContent>
            </Popover>
        </>
    );
};
