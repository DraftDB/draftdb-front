import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AuthPage } from '@/components/auth-form/auth-page';
import { lienVersConnexion } from '@/lib/auth/retour';
import { InscriptionForm } from './inscription-form';

export const InscriptionPage: React.FC = () => {
    const { t } = useTranslation();
    const [params] = useSearchParams();
    return (
        <AuthPage
            title={t('inscription_page.title')}
            description={t('inscription_page.description')}
            link={{
                question: t('inscription_page.has_account'),
                label: t('inscription_page.sign_in'),
                to: lienVersConnexion(params.get('retour')),
            }}
        >
            <InscriptionForm />
        </AuthPage>
    );
};
