import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import { AuthPage } from '@/components/auth-form/auth-page';
import { Button } from '@/components/button/button';
import { useAuth } from '@/hooks/use-auth';
import { deconnecter } from '@/lib/auth/auth-service';
import { validerRetour } from '@/lib/auth/retour';
import { ConnexionForm } from './connexion-form';

/** Pourquoi l'utilisateur est arrivé ici, quand il ne l'a pas demandé. */
const ConnexionNotice: React.FC = () => {
    const { t } = useTranslation();
    const { motif } = useAuth();

    if (motif === 'expiree') {
        return (
            <Alert role="status" className="mb-4">
                <AlertDescription>
                    {t('connexion_page.expired')}
                </AlertDescription>
            </Alert>
        );
    }
    if (motif === 'volontaire_non_fermee') {
        return (
            <Alert variant="destructive" className="mb-4">
                <AlertTitle>{t('connexion_page.not_closed_title')}</AlertTitle>
                <AlertDescription className="grid justify-items-start gap-3">
                    {t('connexion_page.not_closed_description')}
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void deconnecter()}
                    >
                        {t('connexion_page.not_closed_retry')}
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }
    return null;
};

export const ConnexionPage: React.FC = () => {
    const { t } = useTranslation();
    const [params] = useSearchParams();
    const retour = validerRetour(params.get('retour'));
    return (
        <AuthPage
            title={t('connexion_page.title')}
            description={t('connexion_page.description')}
            link={{
                question: t('connexion_page.no_account'),
                label: t('connexion_page.create_account'),
                to: retour
                    ? `/inscription?retour=${encodeURIComponent(retour)}`
                    : '/inscription',
            }}
        >
            <ConnexionNotice />
            <ConnexionForm />
        </AuthPage>
    );
};
