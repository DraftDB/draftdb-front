import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/button/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/card/card';
import { ComptePageLayout } from '@/components/compte-menu/compte-page-layout';
import { useAuth } from '@/hooks/use-auth';
import { deconnecter } from '@/lib/auth/auth-service';
import { MotDePasseForm } from './mot-de-passe-form';

/** « Mon compte » : login, mot de passe (CU 0.3) et déconnexion. */
export const ComptePage: React.FC = () => {
    const { t } = useTranslation();
    const { compte } = useAuth();
    const [isSigningOut, setIsSigningOut] = useState(false);

    return (
        <ComptePageLayout
            title={t('compte_page.title')}
            actions={
                <Button variant="outline" size="sm" asChild>
                    <Link to="/projets">{t('compte_menu.projets')}</Link>
                </Button>
            }
        >
            {compte ? (
                <div className="mx-auto grid w-full max-w-md gap-4 py-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="break-all text-sm">
                            {t('projets_page.connected_as', {
                                login: compte.login,
                            })}
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isSigningOut}
                            onClick={() => {
                                setIsSigningOut(true);
                                void deconnecter();
                            }}
                        >
                            <LogOut className="mr-2 size-4" />
                            {t('compte_menu.sign_out')}
                        </Button>
                    </div>
                    <Card>
                        <CardHeader>
                            <CardTitle aria-level={2}>
                                {t('compte_page.password_title')}
                            </CardTitle>
                            <CardDescription>
                                {t('compte_page.password_description')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <MotDePasseForm login={compte.login} />
                        </CardContent>
                    </Card>
                </div>
            ) : null}
        </ComptePageLayout>
    );
};
