import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useInitialSession } from '@/hooks/use-initial-session';
import { isApiConfigured } from '@/lib/api/http-core';
import { lienVersConnexion, validerRetour } from '@/lib/auth/retour';
import { EcranAttente, EcranInjoignable } from './auth-screens';

const ProtectedRoutes: React.FC = () => {
    const { statut, motif, injoignable, reessayer } = useInitialSession();
    const { pathname, search, hash } = useLocation();

    if (statut === 'connecte') {
        return <Outlet />;
    }
    if (statut === 'deconnecte') {
        // Après une déconnexion demandée, la prochaine personne n'a pas à
        // arriver sur la page de la précédente.
        const volontaire =
            motif === 'volontaire' || motif === 'volontaire_non_fermee';
        return (
            <Navigate
                to={lienVersConnexion(
                    volontaire ? null : `${pathname}${search}${hash}`
                )}
                replace
            />
        );
    }
    return injoignable ? (
        <EcranInjoignable onRetry={reessayer} />
    ) : (
        <EcranAttente />
    );
};

const PublicRoutes: React.FC = () => {
    const { statut, injoignable } = useInitialSession();
    const { search } = useLocation();

    if (statut === 'connecte') {
        const retour = new URLSearchParams(search).get('retour');
        return <Navigate to={validerRetour(retour) ?? '/projets'} replace />;
    }
    // Serveur injoignable : le formulaire s'affiche, il dira la même chose.
    return statut === 'inconnu' && !injoignable ? <EcranAttente /> : <Outlet />;
};

/** Pages réservées à un compte connecté. Mode local : aucun compte, aucun effet. */
export const AuthGuard: React.FC = () =>
    isApiConfigured() ? <ProtectedRoutes /> : <Outlet />;

/**
 * Connexion et inscription : un compte connecté est renvoyé vers la page
 * demandée ou ses projets. Mode local : ces pages n'existent pas.
 */
export const PublicGuard: React.FC = () =>
    isApiConfigured() ? <PublicRoutes /> : <Navigate to="/" replace />;
