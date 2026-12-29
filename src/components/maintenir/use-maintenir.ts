import { useCallback, useEffect, useRef, useState } from 'react';

/** Durée d'appui avant de valider, à garder égale à celle de `.jauge`. */
export const DUREE_MAINTIEN = 1000;

/**
 * Appui maintenu, à la souris ou au doigt.
 * Relâcher avant la fin annule. `aAbouti` dit si le dernier appui est allé
 * au bout, pour ignorer le clic que le navigateur envoie au relâchement.
 */
export const useMaintenir = (onMaintenu: () => void) => {
    const [enCours, setEnCours] = useState(false);
    const minuteur = useRef<ReturnType<typeof setTimeout>>();
    const abouti = useRef(false);

    const annuler = useCallback(() => {
        clearTimeout(minuteur.current);
        minuteur.current = undefined;
        setEnCours(false);
    }, []);

    const commencer = useCallback(() => {
        if (minuteur.current) return;
        abouti.current = false;
        setEnCours(true);
        minuteur.current = setTimeout(() => {
            abouti.current = true;
            annuler();
            onMaintenu();
        }, DUREE_MAINTIEN);
    }, [annuler, onMaintenu]);

    useEffect(() => () => clearTimeout(minuteur.current), []);

    const aAbouti = useCallback(() => abouti.current, []);

    return { enCours, commencer, annuler, aAbouti };
};
