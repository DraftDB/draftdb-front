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
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                        <Link to="/projets">{t('compte_menu.projets')}</Link>
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={isSigningOut}
                        onClick={() => {
                            setIsSigningOut(true);
                            void deconnecter();
                        }}
                    >
                        <LogOut />
                        {t('compte_menu.sign_out')}
                    </Button>
                </div>
            }
        >
            {compte ? (
                <div className="grid gap-6 pb-6 pt-1">
                    <p className="break-all text-sm text-muted-foreground">
                        {t('projets_page.connected_as', {
                            login: compte.login,
                        })}
                    </p>
                    <Card>
                        <CardHeader>
                            <CardTitle aria-level={2}>
                                {t('compte_page.password_title')}
                            </CardTitle>
                            <CardDescription>
                                {t('compte_page.password_description')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="max-w-md">
                            <MotDePasseForm login={compte.login} />
                        </CardContent>
                    </Card>
                </div>
            ) : null}
        </ComptePageLayout>
    );
};
