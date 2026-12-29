import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import { Badge } from '@/components/badge/badge';
import { Button } from '@/components/button/button';
import { ComptePageLayout } from '@/components/compte-menu/compte-page-layout';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Spinner } from '@/components/spinner/spinner';
import { useAuth } from '@/hooks/use-auth';
import { isApiConfigured } from '@/lib/api/http-core';
import {
    describeListerProjetsApiError,
    listerProjets,
} from '@/lib/api/projets-api';
import type { ProjetResume } from '@/lib/api/projets-api';
import type { NouveauProjetState } from '@/pages/editor-page/use-diagram-loader';

const ProjetItem: React.FC<{ projet: ProjetResume }> = ({ projet }) => {
    const { t, i18n } = useTranslation();
    return (
        <li>
            <Link
                to={`/diagrams/${projet.id}`}
                className="block rounded-xl border bg-card p-4 text-card-foreground shadow transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="break-words font-semibold">{projet.nom}</h2>
                    <div className="flex flex-wrap gap-1">
                        {projet.roles.map((role) => (
                            <Badge key={role} variant="secondary">
                                {t(`projets_page.roles.${role}`)}
                            </Badge>
                        ))}
                    </div>
                </div>
                {projet.description ? (
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                        {projet.description}
                    </p>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                    {t('projets_page.created_on', {
                        date: projet.dateCreation.toLocaleDateString(
                            i18n.language,
                            { dateStyle: 'long' }
                        ),
                    })}
                </p>
            </Link>
        </li>
    );
};

type Chargement =
    | { etat: 'chargement' }
    | { etat: 'pret'; projets: ProjetResume[] }
    | { etat: 'erreur'; descriptionKey: string };

/** « Mes projets » : projets du serveur où le compte a un rôle (RG-05). */
export const ProjetsPage: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { compte } = useAuth();
    const idCompte = compte?.id;
    const [chargement, setChargement] = useState<Chargement>({
        etat: 'chargement',
    });
    const [essai, setEssai] = useState(0);

    useEffect(() => {
        if (!idCompte || !isApiConfigured()) {
            return;
        }
        const controller = new AbortController();
        setChargement({ etat: 'chargement' });
        listerProjets({ signal: controller.signal }).then(
            (projets) => {
                if (!controller.signal.aborted) {
                    setChargement({ etat: 'pret', projets });
                }
            },
            (error: unknown) => {
                if (!controller.signal.aborted) {
                    setChargement({
                        etat: 'erreur',
                        descriptionKey: describeListerProjetsApiError(error),
                    });
                }
            }
        );
        return () => controller.abort();
    }, [idCompte, essai]);

    const creerProjet = useCallback(() => {
        const state: NouveauProjetState = { nouveauProjet: true };
        navigate('/', { state });
    }, [navigate]);

    return (
        <ComptePageLayout
            title={t('projets_page.title')}
            actions={
                <Button size="sm" onClick={creerProjet}>
                    <Plus className="mr-1 size-4" />
                    {t('projets_page.new_project')}
                </Button>
            }
        >
            {compte ? (
                <p className="break-all pt-3 text-sm text-muted-foreground">
                    {t('projets_page.connected_as', { login: compte.login })}
                </p>
            ) : null}
            {chargement.etat === 'chargement' ? (
                <div
                    role="status"
                    className="flex flex-1 items-center justify-center"
                >
                    <Spinner size="large" />
                    <span className="sr-only">{t('projets_page.loading')}</span>
                </div>
            ) : chargement.etat === 'erreur' ? (
                <Alert
                    variant="destructive"
                    className="mx-auto mt-6 w-full max-w-3xl"
                >
                    <AlertTitle>{t('projets_page.error_title')}</AlertTitle>
                    <AlertDescription className="grid justify-items-start gap-3">
                        {t(chargement.descriptionKey)}
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEssai((n) => n + 1)}
                        >
                            {t('auth_guard.retry')}
                        </Button>
                    </AlertDescription>
                </Alert>
            ) : chargement.projets.length === 0 ? (
                <EmptyState
                    title={t('projets_page.empty_title')}
                    description={t('projets_page.empty_description')}
                />
            ) : (
                <ul className="mx-auto grid w-full max-w-3xl gap-3 py-6">
                    {chargement.projets.map((projet) => (
                        <ProjetItem key={projet.id} projet={projet} />
                    ))}
                </ul>
            )}
        </ComptePageLayout>
    );
};
