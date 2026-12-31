import type { en } from './locales/en';

type EnTranslation = (typeof en)['translation'];

/**
 * Sections ajoutées par DraftDB : facultatives dans les autres locales
 * (i18next retombe sur l'anglais, `fallbackLng`).
 */
type OptionalTranslationKeys =
    | 'api_errors'
    | 'table_name_dialog'
    | 'new_project_form'
    | 'import_dump_dialog'
    | 'projet_conflict_dialog'
    | 'coherence_panel'
    | 'discussions_panel'
    | 'create_version_dialog'
    | 'invite_participant_dialog'
    | 'participants_dialog'
    | 'temps_reel'
    | 'prise_de_main'
    | 'script_sql'
    | 'migration_script'
    | 'version_workflow'
    | 'projet_details'
    | 'inscription_page'
    | 'connexion_page'
    | 'compte_page'
    | 'compte_menu'
    | 'auth_guard'
    | 'projets_page';

export type LanguageTranslation = Omit<typeof en, 'translation'> & {
    translation: Omit<EnTranslation, OptionalTranslationKeys> &
        Partial<Pick<EnTranslation, OptionalTranslationKeys>>;
};

export type LanguageMetadata = {
    name: string;
    nativeName: string;
    code: string;
};
