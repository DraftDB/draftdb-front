/** Message d'une discussion, au format du back. */
export const messageServeur = (
    id_message: string,
    contenu: string | null = `texte ${id_message}`,
    autres: Record<string, unknown> = {}
) => ({
    id_message,
    nature: 'MESSAGE',
    contenu,
    date_envoi: '2026-12-31T10:00:00Z',
    id_auteur: 'u2',
    auteur: 'zoe',
    ...autres,
});

/** Discussion ouverte sur la table `t`, au format du back. */
export const discussionServeur = (
    id_discussion = 'd1',
    autres: Record<string, unknown> = {}
) => ({
    id_discussion,
    id_projet: 'p',
    id_element: 't',
    element: {
        nature: 'TABLE',
        nom: 'client',
        nom_table: null,
        supprime: false,
    },
    statut: 'OUVERTE',
    date_ouverture: '2026-12-31T10:00:00Z',
    messages: [messageServeur(`${id_discussion}-m1`)],
    ...autres,
});
