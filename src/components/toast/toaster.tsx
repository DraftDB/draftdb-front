import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
    Toast,
    ToastClose,
    ToastDescription,
    ToastProvider,
    ToastTitle,
    ToastViewport,
} from '@/components/toast/toast';
import { useToast } from '@/components/toast/use-toast';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const ECART = 8;
const DEBORD = 10;

/**
 * Notifications empilées : la plus récente devant, les autres dépassent
 * derrière. Le survol ou le focus déplie la pile pour tout lire.
 */
export function Toaster() {
    const { toasts } = useToast();
    const { isSm: enBas } = useBreakpoint('sm');
    const [deplie, setDeplie] = useState(false);
    const [hauteurs, setHauteurs] = useState<Record<string, number>>({});
    const elements = useRef(new Map<string, HTMLLIElement>());

    const ouverts = toasts.filter((toast) => toast.open !== false);
    const cles = ouverts.map((toast) => toast.id).join();

    const mesurer = useCallback(() => {
        const mesures: Record<string, number> = {};
        elements.current.forEach((element, id) => {
            mesures[id] = element.offsetHeight;
        });
        setHauteurs(mesures);
    }, []);

    useLayoutEffect(() => {
        mesurer();
        const observateur = new ResizeObserver(mesurer);
        elements.current.forEach((element) => observateur.observe(element));
        return () => observateur.disconnect();
    }, [mesurer, cles]);

    // Sur la zone et sur chaque carte : les cartes y arrivent par un portail
    // React, la zone ne reçoit donc pas leurs événements.
    const depliage = {
        onPointerEnter: () => setDeplie(true),
        onPointerLeave: () => setDeplie(false),
        onFocus: () => setDeplie(true),
        onBlur: () => setDeplie(false),
    };
    const etale = deplie && ouverts.length > 1;
    const hauteurAvant = (rang: number) =>
        ouverts
            .slice(0, rang)
            .reduce((somme, { id }) => somme + (hauteurs[id] ?? 0) + ECART, 0);

    return (
        <ToastProvider>
            {toasts.map(function ({
                id,
                title,
                description,
                action,
                layout = 'row',
                hideCloseButton = false,
                ...props
            }) {
                const rang = Math.max(
                    0,
                    ouverts.findIndex((toast) => toast.id === id)
                );
                const decalage = etale ? hauteurAvant(rang) : rang * DEBORD;
                return (
                    <Toast
                        key={id}
                        {...props}
                        {...depliage}
                        ref={(element) => {
                            if (element) elements.current.set(id, element);
                            else elements.current.delete(id);
                        }}
                        style={{
                            zIndex: toasts.length - rang,
                            translate: `0 ${enBas ? -decalage : decalage}px`,
                            scale: etale ? '1' : `${1 - rang * 0.04}`,
                        }}
                    >
                        <div
                            className={`grid gap-1${layout === 'column' ? ' w-full' : ''}`}
                        >
                            {title && <ToastTitle>{title}</ToastTitle>}
                            {description && (
                                <ToastDescription>
                                    {description}
                                </ToastDescription>
                            )}
                            {layout === 'column' ? (
                                <div className="mt-2">{action}</div>
                            ) : null}
                        </div>
                        {layout === 'row' ? action : null}
                        {!hideCloseButton ? <ToastClose /> : null}
                    </Toast>
                );
            })}
            <ToastViewport
                {...depliage}
                // La zone couvre toute la pile, sans trou entre les cartes.
                style={
                    etale
                        ? { minHeight: hauteurAvant(ouverts.length) + 32 }
                        : undefined
                }
            />
        </ToastProvider>
    );
}
