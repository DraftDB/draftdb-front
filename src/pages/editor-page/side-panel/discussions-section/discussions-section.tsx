import React, {
    useCallback,
    useEffect,
    useRef,
    useSyncExternalStore,
} from 'react';
import { ArrowLeft, Loader2, MessageSquarePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { EmptyState } from '@/components/empty-state/empty-state';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDiscussions } from '@/hooks/use-discussions';
import { useFocusOn } from '@/hooks/use-focus-on';
import { locateElement } from '@/lib/coherence/locate-element';
import { cleNouvelle } from '@/lib/discussions/seance-discussions';
import type { Discussion } from '@/lib/domain/discussion';
import { CarteDiscussion } from './carte-discussion';
import { FormulaireMessage } from './formulaire-message';

/** Discussions du projet, ou d'un seul élément (CU 2.8 à 2.11). */
export const DiscussionsSection: React.FC = () => {
    const { t } = useTranslation();
    const { tables, schemaEnPause } = useChartDB();
    const { focusOnTable } = useFocusOn();
    const seance = useDiscussions();
    const { charger, changerVue, ecrire, ouvrir } = seance;
    const { discussions, chargement, charge, erreur } = useSyncExternalStore(
        seance.etat.abonner,
        seance.etat.lire
    );
    const { element, rediger, depliees, aFocaliser, demande } =
        useSyncExternalStore(seance.vue.abonner, seance.vue.lire);

    // Venu d'une icône du schéma : le focus suit jusqu'au panneau.
    const titreRef = useRef<HTMLHeadingElement>(null);
    const demandeVueRef = useRef(0);
    useEffect(() => {
        if (demande !== demandeVueRef.current) {
            demandeVueRef.current = demande;
            if (element && !rediger) {
                titreRef.current?.focus();
            }
        }
    }, [demande, element, rediger]);
    const oublierFocus = useCallback(
        () => changerVue({ aFocaliser: null }),
        [changerVue]
    );

    /** Le schéma affiché fait foi ; en pause, il diffère du serveur. */
    const situer = (idElement: string, connu?: Discussion['element']) => {
        const place = locateElement(idElement, tables, []);
        return {
            idTable: place && 'tableId' in place ? place.tableId : undefined,
            libelle: place?.label ?? connu?.libelle ?? element?.libelle ?? '',
            supprime: !place && (!schemaEnPause || !!connu?.supprime),
        };
    };

    const affichees = element
        ? discussions.filter(({ idElement }) => idElement === element.id)
        : discussions;
    const cible = element && situer(element.id, affichees.at(0)?.element);

    const deplier = (id: string, depliee: boolean) => {
        const suivantes = new Set(depliees);
        if (depliee) {
            suivantes.add(id);
        } else {
            suivantes.delete(id);
        }
        changerVue({ depliees: suivantes });
    };

    return (
        <section
            className="flex flex-1 flex-col overflow-hidden px-2"
            data-testid="discussions-section"
        >
            <div className="flex flex-col gap-2 py-2">
                {element ? (
                    <Button
                        variant="ghost"
                        className="h-7 gap-1 self-start px-2 text-xs"
                        data-testid="discussions-show-all"
                        onClick={() =>
                            changerVue({ element: null, rediger: false })
                        }
                    >
                        <ArrowLeft className="size-4" />
                        {t('discussions_panel.show_all')}
                    </Button>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                    <h2
                        ref={titreRef}
                        tabIndex={-1}
                        className="min-w-0 text-sm font-semibold outline-none [overflow-wrap:anywhere]"
                    >
                        {cible
                            ? t('discussions_panel.title_element', {
                                  element: cible.libelle,
                              })
                            : t('discussions_panel.title')}
                    </h2>
                    {element && !rediger && !cible?.supprime ? (
                        <Button
                            variant="secondary"
                            className="h-8 shrink-0 gap-1 p-2 text-xs"
                            data-testid="discussion-new"
                            onClick={() => changerVue({ rediger: true })}
                        >
                            <MessageSquarePlus className="size-4" />
                            {t('discussions_panel.new')}
                        </Button>
                    ) : null}
                </div>
                {erreur ? (
                    <div
                        role="alert"
                        className="flex flex-col items-start gap-2 text-xs text-destructive"
                        data-testid="discussions-error"
                    >
                        <p>
                            {t('discussions_panel.errors.load_title')}{' '}
                            {t(erreur)}
                        </p>
                        <Button
                            variant="secondary"
                            className="h-8 px-3 text-xs"
                            onClick={() => void charger()}
                        >
                            {t('discussions_panel.retry')}
                        </Button>
                    </div>
                ) : null}
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-4">
                {element && rediger ? (
                    <div className="rounded-xl border bg-card p-3">
                        <FormulaireMessage
                            // Redemandé depuis le schéma : reprend le focus.
                            key={`${element.id}/${demande}`}
                            cle={cleNouvelle(element.id)}
                            libelle={t('discussions_panel.form.new_label')}
                            placeholder={t(
                                'discussions_panel.form.new_placeholder'
                            )}
                            libelleEnvoi={t(
                                'discussions_panel.form.new_submit'
                            )}
                            autoFocus
                            empechement={
                                cible?.supprime
                                    ? t('discussions_panel.deleted_new')
                                    : undefined
                            }
                            onEnvoyer={() => ouvrir(element.id)}
                            onAnnuler={() => {
                                ecrire(cleNouvelle(element.id), '');
                                changerVue({ rediger: false });
                            }}
                        />
                    </div>
                ) : null}
                {affichees.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                        {affichees.map((discussion) => {
                            const { idTable, libelle, supprime } = situer(
                                discussion.idElement,
                                discussion.element
                            );
                            return (
                                <CarteDiscussion
                                    key={discussion.id}
                                    discussion={discussion}
                                    libelle={libelle}
                                    supprime={supprime}
                                    onLocaliser={
                                        idTable
                                            ? () => focusOnTable(idTable)
                                            : undefined
                                    }
                                    depliee={depliees.has(discussion.id)}
                                    onDeplier={(depliee) =>
                                        deplier(discussion.id, depliee)
                                    }
                                    aFocaliser={aFocaliser === discussion.id}
                                    onFocalisee={oublierFocus}
                                />
                            );
                        })}
                    </ul>
                ) : chargement && !charge ? (
                    <p
                        role="status"
                        className="flex items-center gap-2 px-2 py-4 text-sm text-muted-foreground"
                        data-testid="discussions-loading"
                    >
                        <Loader2 className="size-4 animate-spin" />
                        {t('discussions_panel.loading')}
                    </p>
                ) : !charge || rediger ? null : element ? (
                    <p
                        className="px-2 py-4 text-sm text-muted-foreground"
                        data-testid="discussions-empty-element"
                    >
                        {t('discussions_panel.empty_element')}
                    </p>
                ) : (
                    <EmptyState
                        title={t('discussions_panel.empty')}
                        description={t('discussions_panel.empty_description')}
                        className="mt-10"
                    />
                )}
            </div>
        </section>
    );
};
