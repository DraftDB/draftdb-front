import type { LanguageMetadata, LanguageTranslation } from '../types';

export const fr: LanguageTranslation = {
    translation: {
        editor_sidebar: {
            new_diagram: 'Nouveau',
            browse: 'Ouvrir',
            tables: 'Tables',
            refs: 'Refs',
            dependencies: 'Dépendances',
            custom_types: 'Types Personnalisés',
            visuals: 'Visuels',
        },
        menu: {
            actions: {
                actions: 'Actions',
                new: 'Nouveau...',
                browse: 'Toutes les bases de données...',
                create_version: 'Créer une version nommée…',
                consult_version: 'Consulter une version antérieure…',
                compare_versions: 'Comparer deux versions…',
                save: 'Enregistrer',
                import: 'Importer Base de Données',
                export_sql: 'Exporter SQL',
                export_as: 'Exporter en tant que',
                delete_diagram: 'Supprimer',
            },
            edit: {
                edit: 'Édition',
                undo: 'Annuler',
                redo: 'Rétablir',
                clear: 'Effacer',
            },
            view: {
                view: 'Affichage',
                show_sidebar: 'Afficher la Barre Latérale',
                hide_sidebar: 'Cacher la Barre Latérale',
                hide_cardinality: 'Cacher la Cardinalité',
                show_cardinality: 'Afficher la Cardinalité',
                hide_field_attributes: 'Masquer les Attributs de Champ',
                show_field_attributes: 'Afficher les Attributs de Champ',
                zoom_on_scroll: 'Zoom sur le Défilement',
                show_views: 'Vues de Base de Données',
                theme: 'Thème',
                show_dependencies: 'Afficher les Dépendances',
                hide_dependencies: 'Masquer les Dépendances',
                show_minimap: 'Afficher la Mini Carte',
                hide_minimap: 'Masquer la Mini Carte',
            },
            backup: {
                backup: 'Sauvegarde',
                export_diagram: 'Exporter le diagramme',
                restore_diagram: 'Restaurer le diagramme',
            },
            help: {
                help: 'Aide',
                docs_website: 'Documentation',
                join_discord: 'Rejoignez-nous sur Discord',
            },
        },

        delete_diagram_alert: {
            title: 'Supprimer le Diagramme',
            description:
                'Cette action est irréversible. Cela supprimera définitivement le diagramme.',
            cancel: 'Annuler',
            delete: 'Supprimer',
        },

        clear_diagram_alert: {
            title: 'Effacer le Diagramme',
            description:
                'Cette action est irréversible. Cela supprimera définitivement toutes les données dans le diagramme.',
            cancel: 'Annuler',
            clear: 'Effacer',
        },

        reorder_diagram_alert: {
            title: 'Organiser Automatiquement le Diagramme',
            description:
                'Cette action réorganisera toutes les tables dans le diagramme. Voulez-vous continuer ?',
            reorder: 'Organiser Automatiquement',
            cancel: 'Annuler',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Échec de la copie',
                description: 'Presse-papiers non pris en charge',
            },
            failed: {
                title: 'Échec de la copie',
                description: 'Quelque chose a mal tourné. Veuillez réessayer.',
            },
        },

        theme: {
            system: 'Système',
            light: 'Clair',
            dark: 'Sombre',
        },

        zoom: {
            on: 'Activé',
            off: 'Désactivé',
        },

        last_saved: 'Dernière sauvegarde',
        saved: 'Enregistré',
        loading_diagram: 'Chargement du diagramme...',
        deselect_all: 'Tout désélectionner',
        select_all: 'Tout sélectionner',
        clear: 'Effacer',
        show_more: 'Afficher Plus',
        show_less: 'Afficher Moins',
        copy_to_clipboard: 'Copier dans le presse-papiers',
        copied: 'Copié !',

        side_panel: {
            view_all_options: 'Voir toutes les Options...',
            tables_section: {
                tables: 'Tables',
                add_table: 'Ajouter une Table',
                add_view: 'Ajouter une Vue',
                filter: 'Filtrer',
                collapse: 'Réduire Tout',
                clear: 'Effacer le Filtre',
                no_results:
                    'Aucune table trouvée correspondant à votre filtre.',
                show_list: 'Afficher la Liste des Tableaux',
                show_dbml: "Afficher l'éditeur DBML",
                all_hidden: 'Toutes les tables sont masquées',
                show_all: 'Tout afficher',

                table: {
                    fields: 'Champs',
                    nullable: 'Nullable?',
                    primary_key: 'Clé Primaire',
                    indexes: 'Index',
                    check_constraints: 'Contraintes de vérification',
                    comments: 'Commentaires',
                    no_comments: 'Pas de commentaires',
                    add_field: 'Ajouter un Champ',
                    add_index: 'Ajouter un Index',
                    add_check: 'Ajouter une vérification',
                    index_select_fields: 'Sélectionner des champs',
                    no_types_found: 'Aucun type trouvé',
                    field_name: 'Nom',
                    field_name_empty: 'Le nom du champ ne peut pas être vide',
                    field_type: 'Type',
                    field_actions: {
                        title: 'Attributs du Champ',
                        unique: 'Unique',
                        auto_increment: 'Auto-incrément',
                        comments: 'Commentaires',
                        no_comments: 'Pas de commentaires',
                        delete_field: 'Supprimer le Champ',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Précision',
                        scale: 'Échelle',
                    },
                    index_actions: {
                        title: "Attributs de l'Index",
                        name: 'Nom',
                        unique: 'Unique',
                        index_type: "Type d'index",
                        delete_index: "Supprimer l'Index",
                    },
                    check_constraint_actions: {
                        title: 'Contrainte de vérification',
                        expression: 'Expression',
                        delete: 'Supprimer la contrainte',
                    },
                    table_actions: {
                        title: 'Actions de la Table',
                        add_field: 'Ajouter un Champ',
                        add_index: 'Ajouter un Index',
                        duplicate_table: 'Tableau dupliqué',
                        delete_table: 'Supprimer la Table',
                        change_schema: 'Changer le Schéma',
                    },
                },
                empty_state: {
                    title: 'Aucune table',
                    description: 'Créez une table pour commencer',
                },
            },
            refs_section: {
                refs: 'Refs',
                filter: 'Filtrer',
                collapse: 'Réduire Tout',
                add_relationship: 'Ajouter une Relation',
                relationships: 'Relations',
                dependencies: 'Dépendances',
                relationship: {
                    relationship: 'Relation',
                    primary: 'Table Principale',
                    foreign: 'Table Liée',
                    cardinality: 'Cardinalité',
                    delete_relationship: 'Supprimer',
                    switch_tables: 'Inverser les tables',
                    relationship_actions: {
                        title: 'Actions',
                        delete_relationship: 'Supprimer',
                    },
                },
                dependency: {
                    dependency: 'Dépendance',
                    table: 'Table',
                    dependent_table: 'Vue Dépendante',
                    delete_dependency: 'Supprimer',
                    dependency_actions: {
                        title: 'Actions',
                        delete_dependency: 'Supprimer',
                    },
                },
                empty_state: {
                    title: 'Aucune relation',
                    description: 'Créez une relation pour commencer',
                },
            },

            areas_section: {
                areas: 'Zones',
                add_area: 'Ajouter une Zone',
                filter: 'Filtrer',
                clear: 'Effacer le Filtre',
                no_results: 'Aucune zone trouvée correspondant à votre filtre.',

                area: {
                    area_actions: {
                        title: 'Actions de la Zone',
                        edit_name: 'Modifier le Nom',
                        delete_area: 'Supprimer la Zone',
                    },
                },
                empty_state: {
                    title: 'Aucune zone',
                    description: 'Créez une zone pour commencer',
                },
            },

            visuals_section: {
                visuals: 'Visuels',
                tabs: {
                    areas: 'Zones',
                    notes: 'Notes',
                },
            },

            notes_section: {
                filter: 'Filtrer',
                add_note: 'Ajouter une Note',
                no_results: 'Aucune note trouvée',
                clear: 'Effacer le Filtre',
                empty_state: {
                    title: 'Pas de Notes',
                    description:
                        'Créez une note pour ajouter des annotations de texte sur le canevas',
                },
                note: {
                    empty_note: 'Note vide',
                    note_actions: {
                        title: 'Actions de Note',
                        edit_content: 'Modifier le Contenu',
                        delete_note: 'Supprimer la Note',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Types Personnalisés',
                filter: 'Filtrer',
                clear: 'Effacer le Filtre',
                no_results:
                    'Aucun type personnalisé trouvé correspondant à votre filtre.',
                new_type: 'Nouveau Type',
                empty_state: {
                    title: 'Aucun type personnalisé',
                    description:
                        "Les types personnalisés apparaîtront ici lorsqu'ils seront disponibles dans votre base de données",
                },
                custom_type: {
                    kind: 'Type',
                    enum_values: 'Valeurs Enum',
                    composite_fields: 'Champs',
                    no_fields: 'Aucun champ défini',
                    no_values: "Aucune valeur d'énumération définie",
                    field_name_placeholder: 'Nom du champ',
                    field_type_placeholder: 'Sélectionner le type',
                    add_field: 'Ajouter un Champ',
                    no_fields_tooltip:
                        'Aucun champ défini pour ce type personnalisé',
                    custom_type_actions: {
                        title: 'Actions',
                        highlight_fields: 'Surligner les Champs',
                        delete_custom_type: 'Supprimer',
                        clear_field_highlight: 'Effacer le Surlignage',
                    },
                    delete_custom_type: 'Supprimer le Type',
                },
            },
        },

        toolbar: {
            zoom_in: 'Zoom Avant',
            zoom_out: 'Zoom Arrière',
            save: 'Enregistrer',
            show_all: 'Afficher Tout',
            undo: 'Annuler',
            redo: 'Rétablir',
            reorder_diagram: 'Organiser Automatiquement le Diagramme',
            // TODO: Translate
            clear_custom_type_highlight: 'Clear highlight for "{{typeName}}"',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Surligner les tables chevauchées',
            filter: 'Filtrer les Tables',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Quelle est votre Base de Données ?',
                description:
                    'Chaque base de données a ses propres fonctionnalités et capacités uniques.',
                check_examples_long: 'Voir les Exemples',
                check_examples_short: 'Exemples',
            },

            import_database: {
                title: 'Importer votre Base de Données',
                database_edition: 'Édition de la Base de Données :',
                step_1: 'Exécutez ce script dans votre base de données :',
                step_2: 'Collez le résultat du script ici →',
                script_results_placeholder: 'Résultats du script ici...',
                ssms_instructions: {
                    button_text: 'Instructions SSMS',
                    title: 'Instructions',
                    step_1: 'Allez dans Outils > Options > Résultats des Requêtes > SQL Server.',
                    step_2: 'Si vous utilisez "Résultats en Grille", changez le nombre maximum de caractères récupérés pour les données non-XML (définir à 9999999).',
                },
                instructions_link: "Besoin d'aide ? Regardez comment",
                check_script_result: 'Vérifier le résultat du Script',
            },

            cancel: 'Annuler',
            back: 'Retour',
            import_from_file: "Importer à partir d'un fichier",
            empty_diagram: 'Base de données vide',
            continue: 'Continuer',
            import: 'Importer',
        },

        open_diagram_dialog: {
            title: 'Ouvrir Base de Données',
            description:
                'Sélectionnez un diagramme à ouvrir dans la liste ci-dessous.',
            table_columns: {
                name: 'Nom',
                created_at: 'Créé le',
                last_modified: 'Dernière modification',
                tables_count: 'Tables',
            },
            cancel: 'Annuler',
            open: 'Ouvrir',
            new_database: 'Nouvelle Base de Données',

            diagram_actions: {
                open: 'Ouvrir',
                duplicate: 'Dupliquer',
                delete: 'Supprimer',
            },
        },

        export_sql_dialog: {
            title: 'Exporter SQL',
            description:
                'Exportez le schéma de votre diagramme en script {{databaseType}}',
            close: 'Fermer',
            error: {
                message:
                    'Erreur lors de la génération du script SQL. Veuillez réessayer plus tard.',
            },
        },

        export_image_dialog: {
            title: "Exporter l'image",
            description:
                "Choisissez le facteur d'échelle pour l'image exportée.",
            scale_1x: '1x (Basse qualité)',
            scale_2x: '2x (Qualité normale)',
            scale_4x: '4x (Meilleure qualité)',
            cancel: 'Annuler',
            export: 'Exporter',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
        },

        new_table_schema_dialog: {
            title: 'Sélectionner un Schéma',
            description:
                'Plusieurs schémas sont actuellement affichés. Sélectionnez-en un pour la nouvelle table.',
            cancel: 'Annuler',
            confirm: 'Confirmer',
        },

        star_us_dialog: {
            title: 'Aidez-nous à nous améliorer',
            description:
                "Souhaitez-vous nous donner une étoile sur GitHub ? Il ne suffit que d'un clic !",
            close: 'Pas maintenant',
            confirm: 'Bien sûr !',
        },

        update_table_schema_dialog: {
            title: 'Modifier le Schéma',
            description: 'Mettre à jour le schéma de la table "{{tableName}}"',
            cancel: 'Annuler',
            confirm: 'Modifier',
        },
        create_table_schema_dialog: {
            title: 'Créer un Nouveau Schéma',
            description:
                "Aucun schéma n'existe encore. Créez votre premier schéma pour organiser vos tables.",
            create: 'Créer',
            cancel: 'Annuler',
        },

        create_relationship_dialog: {
            title: 'Créer une Relation',
            primary_table: 'Table Principale',
            primary_field: 'Champ Principal',
            referenced_table: 'Table Référencée',
            referenced_field: 'Champ Référencé',
            primary_table_placeholder: 'Sélectionner une table',
            primary_field_placeholder: 'Sélectionner un champ',
            referenced_table_placeholder: 'Sélectionner une table',
            referenced_field_placeholder: 'Sélectionner un champ',
            no_tables_found: 'Aucune table trouvée',
            no_fields_found: 'Aucun champ trouvé',
            create: 'Créer',
            cancel: 'Annuler',
        },

        import_database_dialog: {
            title: 'Importer dans le Diagramme Actuel',
            override_alert: {
                title: 'Importer Base de Données',
                content: {
                    alert: "L'importation de ce diagramme affectera les tables et relations existantes.",
                    new_tables:
                        '<bold>{{newTablesNumber}}</bold> nouvelles tables seront ajoutées.',
                    new_relationships:
                        '<bold>{{newRelationshipsNumber}}</bold> nouvelles relations seront créées.',
                    tables_override:
                        '<bold>{{tablesOverrideNumber}}</bold> tables seront écrasées.',
                    proceed: 'Voulez-vous continuer ?',
                },
                import: 'Importer',
                cancel: 'Annuler',
            },
        },
        export_diagram_dialog: {
            title: 'Exporter le Diagramme',
            description: "Sélectionner le format d'exportation :",
            format_json: 'JSON',
            cancel: 'Annuler',
            export: 'Exporter',
            error: {
                title: "Erreur lors de l'exportation du diagramme",
                description: "Une erreur s'est produite. Veuillez réessayer.",
            },
        },
        import_diagram_dialog: {
            title: 'Importer un diagramme',
            description: 'Coller le diagramme au format JSON ci-dessous :',
            cancel: 'Annuler',
            import: 'Exporter',
            error: {
                title: "Erreur lors de l'exportation du diagramme",
                description:
                    "Le diagramme JSON n'est pas valide. Veuillez vérifier le JSON et réessayer.",
            },
        },
        import_dbml_dialog: {
            example_title: "Exemple d'importation DBML",
            title: 'Import DBML',
            description:
                'Importer un schéma de base de données à partir du format DBML.',
            import: 'Importer',
            cancel: 'Annuler',
            skip_and_empty: 'Passer et vider',
            show_example: 'Afficher un exemple',
            error: {
                title: 'Erreur',
                description:
                    "Erreur d'analyse du DBML. Veuillez vérifier la syntaxe.",
            },
        },
        relationship_type: {
            one_to_one: 'Un à Un',
            one_to_many: 'Un à Plusieurs',
            many_to_one: 'Plusieurs à Un',
            many_to_many: 'Plusieurs à Plusieurs',
        },

        canvas_context_menu: {
            new_table: 'Nouvelle Table',
            new_view: 'Nouvelle Vue',
            new_relationship: 'Nouvelle Relation',
            new_area: 'Nouvelle Zone',
            new_note: 'Nouvelle Note',
        },

        table_node_context_menu: {
            edit_table: 'Éditer la Table',
            duplicate_table: 'Tableau Dupliqué',
            delete_table: 'Supprimer la Table',
            add_relationship: 'Ajouter une Relation',
        },

        canvas: {
            all_tables_hidden: 'Toutes les tables sont masquées',
            show_all_tables: 'Tout afficher',
        },

        canvas_filter: {
            title: 'Filtrer les Tables',
            search_placeholder: 'Rechercher des tables...',
            group_by_schema: 'Grouper par Schéma',
            group_by_area: 'Grouper par Zone',
            no_tables_found: 'Aucune table trouvée',
            empty_diagram_description: 'Créez une table pour commencer',
            no_tables_description:
                'Essayez de modifier votre recherche ou filtre',
            clear_filter: 'Effacer le filtre',
        },

        snap_to_grid_tooltip:
            'Aligner sur la grille (maintenir la touche {{key}})',

        tool_tips: {
            double_click_to_edit: 'Double-cliquez pour modifier',
        },

        language_select: {
            change_language: 'Langue',
        },

        on: 'Activé',
        off: 'Désactivé',

        table_name_dialog: {
            table_title: 'Nommer la table',
            view_title: 'Nommer la vue',
            description:
                "Choisissez un nom avant l'envoi de la table au serveur.",
            label: 'Nom',
            confirm: 'Créer',
            cancel: 'Annuler',
            errors: {
                empty: 'Le nom ne peut pas être vide',
                too_long: 'Le nom ne peut pas dépasser {{max}} caractères',
                taken: 'Une table portant ce nom existe déjà dans ce schéma',
            },
        },

        import_dump_dialog: {
            menu_item: 'Dump SQL (serveur)',
            title: 'Importer un dump SQL',
            description:
                'Choisissez un fichier .sql. Il est analysé dans votre navigateur : seuls le schéma obtenu et un rapport des instructions non traduites sont envoyés au serveur, jamais le fichier lui-même.',
            dialect: 'Dialecte SQL',
            dialect_placeholder: 'Choisir un dialecte',
            dialect_required:
                "Choisissez le dialecte du dump avant d'importer.",
            parse_error_title: 'Fichier SQL illisible',
            parse_error_description:
                "Le fichier n'a pas pu être analysé. Rien n'a été envoyé. Choisissez un autre fichier ou vérifiez le dialecte.",
            no_tables:
                "Aucune table n'a été trouvée dans ce fichier. Rien n'a été envoyé.",
            confirm_title: 'Remplacer le schéma actuel ?',
            confirm_description:
                "Le projet contient déjà {{count}} table(s). L'import les remplace : l'état précédent est supprimé logiquement et reste dans l'historique.",
            confirm_description_unknown:
                "Le projet contient déjà un schéma. L'import le remplace : l'état précédent est supprimé logiquement et reste dans l'historique.",
            replace: 'Remplacer',
            cancel: 'Annuler',
            import: 'Importer',
            close: 'Fermer',
            success_title: 'Dump importé',
            success_description:
                '{{count}} élément(s) créé(s) (import n° {{sequence}}).',
            report_title: 'Instructions non reprises',
            report_empty: 'Toutes les instructions ont été traduites.',
            report_summary: '{{count}} instruction(s) non reprise(s).',
            report_line: 'Ligne',
            report_type: 'Type',
            report_reason: 'Raison',
            report_truncated:
                'Affichage des {{shown}} premières entrées sur {{total}}.',
            local_update_error_title: 'Importé sur le serveur, non affiché ici',
            local_update_error:
                "Le dump a bien été enregistré sur le serveur, mais le diagramme n'a pas pu être mis à jour dans cette fenêtre. Rechargez la page pour afficher le schéma importé ; inutile de réimporter le fichier.",
        },

        inscription_page: {
            title: 'Créer un compte',
            description: 'Choisissez un login et un mot de passe.',
            login_label: 'Login',
            password_label: 'Mot de passe',
            password_hint: '{{min}} caractères minimum.',
            confirmation_label: 'Confirmer le mot de passe',
            submit: 'Créer le compte',
            submitting: 'Création…',
            has_account: 'Déjà un compte ?',
            sign_in: 'Se connecter',
            errors: {
                login: {
                    required: 'Le login est obligatoire',
                    too_long:
                        'Le login ne peut pas dépasser {{max}} caractères',
                },
                mot_de_passe: {
                    required: 'Le mot de passe est obligatoire',
                    too_short:
                        'Le mot de passe doit contenir au moins {{min}} caractères',
                    too_long:
                        'Le mot de passe ne peut pas dépasser {{max}} caractères',
                },
                confirmation_mot_de_passe: {
                    required: 'Confirmez le mot de passe',
                    mismatch: 'Les deux mots de passe sont différents',
                },
            },
        },

        connexion_page: {
            title: 'Se connecter',
            description: 'Entrez votre login et votre mot de passe.',
            login_label: 'Login',
            password_label: 'Mot de passe',
            submit: 'Se connecter',
            submitting: 'Connexion…',
            no_account: 'Pas encore de compte ?',
            create_account: 'Créer un compte',
            expired: 'Votre session a expiré. Reconnectez-vous pour continuer.',
            not_closed_title: 'Déconnexion incomplète',
            not_closed_description:
                "Vous êtes déconnecté de cette page, mais le serveur n'a pas répondu : votre connexion y est encore ouverte. Sur un ordinateur partagé, réessayez avant de partir.",
            not_closed_retry: 'Réessayer la déconnexion',
        },

        compte_page: {
            title: 'Mon compte',
            password_title: 'Changer le mot de passe',
            password_description:
                'Vos connexions sur les autres appareils seront fermées.',
            current_label: 'Mot de passe actuel',
            new_label: 'Nouveau mot de passe',
            confirmation_label: 'Confirmer le nouveau mot de passe',
            submit: 'Changer le mot de passe',
            submitting: 'Changement…',
            success:
                'Mot de passe changé. Vos autres connexions ont été fermées.',
            errors: {
                mot_de_passe_actuel: {
                    required: 'Le mot de passe actuel est obligatoire',
                    too_long:
                        'Le mot de passe ne peut pas dépasser {{max}} caractères',
                },
                nouveau_mot_de_passe: {
                    required: 'Le nouveau mot de passe est obligatoire',
                    too_short:
                        'Le mot de passe doit contenir au moins {{min}} caractères',
                    too_long:
                        'Le mot de passe ne peut pas dépasser {{max}} caractères',
                    same: "Le nouveau mot de passe doit être différent de l'actuel",
                },
                confirmation_mot_de_passe: {
                    required: 'Confirmez le nouveau mot de passe',
                    mismatch: 'Les deux mots de passe sont différents',
                },
            },
        },

        compte_menu: {
            label: 'Compte de {{login}}',
            projets: 'Mes projets',
            compte: 'Mon compte',
            sign_out: 'Se déconnecter',
        },

        auth_guard: {
            loading: 'Vérification de la connexion…',
            unreachable_title: 'Serveur injoignable',
            unreachable_description:
                "Impossible de vérifier votre connexion. Vous n'avez pas été déconnecté.",
            retry: 'Réessayer',
        },

        projets_page: {
            title: 'Mes projets',
            connected_as: 'Connecté en tant que {{login}}',
            new_project: 'Nouveau projet',
            loading: 'Chargement des projets…',
            created_on: 'Créé le {{date}}',
            empty_title: 'Aucun projet',
            empty_description:
                'Créez un projet. Ceux auxquels un responsable vous invite apparaîtront aussi ici.',
            roles: {
                responsable: 'Responsable',
                concepteur: 'Concepteur',
                relecteur: 'Relecteur',
            },
            error_title: 'Impossible de charger vos projets',
            errors: {
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
        },

        new_project_form: {
            title: 'Nouveau projet',
            description:
                "Donnez un nom à votre projet. Le dialecte de base de données n'est pas demandé.",
            name_label: 'Nom',
            name_placeholder: 'Mon projet',
            description_label: 'Description (facultative)',
            description_placeholder: 'De quoi parle ce projet ?',
            create: 'Créer le projet',
            creating: 'Création…',
            cancel: 'Annuler',
            errors: {
                required: 'Le nom ne peut pas être vide',
                name_too_long: 'Le nom ne peut pas dépasser {{max}} caractères',
                description_too_long:
                    'La description ne peut pas dépasser {{max}} caractères',
            },
        },

        projet_conflict_dialog: {
            title: 'Votre copie locale diffère du serveur',
            description:
                'Le projet « {{name}} » enregistré dans ce navigateur ne correspond pas à la version du serveur. Quelle version voulez-vous ouvrir ?',
            use_server: 'Utiliser la version du serveur',
            keep_local: 'Garder ma version locale',
        },

        invite_participant_dialog: {
            description:
                'Saisissez le login exact de la personne. Elle accède aussitôt au projet.',
            login_label: 'Login',
            roles_label: 'Rôles',
            roles_help: {
                concepteur: 'Peut modifier le schéma.',
                relecteur: 'Peut approuver ou refuser une version.',
            },
            invite: 'Inviter',
            inviting: 'Invitation…',
            added: 'Participant ajouté : {{login}}',
            field_errors: {
                login_required: 'Saisissez le login de la personne.',
                login_too_long:
                    'Le login ne peut pas dépasser {{max}} caractères.',
            },
            errors: {
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    'Seul le responsable du projet peut inviter un participant.',
                utilisateur_inconnu: 'Ce login ne correspond à aucun compte.',
                not_found:
                    'Le projet est introuvable, ou le serveur ne propose pas encore cette fonction.',
                deja_participant: 'Cette personne participe déjà au projet.',
                aucun_role: 'Choisissez au moins un rôle.',
                validation: 'Le serveur a refusé cette invitation.',
                network:
                    "Le serveur n'a pas répondu. L'invitation a peut-être été enregistrée : vous pouvez réessayer, une personne déjà ajoutée ne le sera pas deux fois.",
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
        },

        participants_dialog: {
            menu_item: 'Participants…',
            title: 'Participants',
            description: 'Les personnes qui ont accès à ce projet.',
            vous: '(vous)',
            loading: 'Chargement des participants…',
            retry: 'Réessayer',
            close: 'Fermer',
            role_de: '{{role}} : {{login}}',
            dernier_role: 'Il faut au moins un rôle.',
            actions_de: 'Actions pour {{login}}',
            cancel: 'Annuler',
            retirer: {
                action: 'Retirer du projet',
                title: 'Retirer {{login}} du projet ?',
                description:
                    "Cette personne perdra aussitôt l'accès au projet. Ses contributions sont conservées, et vous pourrez l'inviter de nouveau.",
            },
            transmettre: {
                action: 'Transmettre le rôle de responsable',
                title: 'Transmettre le rôle de responsable à {{login}} ?',
                description:
                    'Vous ne pourrez plus gérer les participants ni créer de version. Vous resterez concepteur du projet.',
            },
            errors: {
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    "Vous n'avez pas ou plus les droits nécessaires sur ce projet.",
                participant_introuvable:
                    'Cette personne ne participe plus au projet.',
                responsable_non_retirable:
                    "Le responsable ne peut pas être retiré : transmettez d'abord son rôle.",
                not_found: 'Le projet est introuvable.',
                validation: 'Le serveur a refusé cette modification.',
                network:
                    "Le serveur n'a pas répondu. Réessayez dans un instant.",
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
        },

        prise_de_main: {
            etats: {
                libre: 'Main libre',
                moi: 'Vous avez la main',
                autre: '{{login}} a la main',
            },
            demandes_en_attente_one: '{{count}} demande en attente',
            demandes_en_attente_other: '{{count}} demandes en attente',
            aide: {
                libre: 'Chacun modifie le schéma selon ses rôles. Prenez la main pour être seul à le modifier.',
                moi: 'Vous êtes seul à pouvoir modifier le schéma. Rendez la main quand vous avez fini.',
                autre: "Vous ne pouvez pas modifier le schéma tant qu'elle n'est pas rendue.",
            },
            demander: 'Demander la main',
            prendre: 'Prendre la main',
            rendre: 'Rendre la main',
            retirer: 'Retirer la main',
            attente: 'Votre demande attend la réponse du responsable.',
            annuler: 'Annuler ma demande',
            demandes: 'Demandes',
            accepter: 'Accepter',
            accepter_de: 'Donner la main à {{login}}',
            refuser: 'Refuser',
            refuser_de: 'Refuser la demande de {{login}}',
            obtenue: {
                title: 'Vous avez la main',
                description:
                    'Vous êtes seul à pouvoir modifier le schéma. Rendez la main quand vous avez fini.',
            },
            prise: {
                title: '{{login}} a la main',
                description:
                    "Le schéma est en lecture seule jusqu'à ce qu'elle soit rendue.",
            },
            demande: {
                title: '{{login}} demande la main',
                description:
                    "Répondez avec le bouton en forme de main, en haut de l'éditeur.",
            },
            perdue: {
                title: "Vous n'avez plus la main",
                description:
                    'Le responsable vous l’a retirée, ou votre connexion a été coupée trop longtemps.',
            },
            refusee: {
                title: 'Demande refusée',
                description: 'Le responsable ne vous a pas donné la main.',
            },
            erreurs: {
                title: 'Action impossible',
                deja_change:
                    'La situation vient de changer. Vérifiez qui a la main, puis réessayez.',
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden: 'Vos rôles ne vous permettent pas de faire cela.',
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
        },

        temps_reel: {
            etats: {
                connexion: 'Connexion…',
                en_direct: 'En direct',
                reconnexion: 'Reconnexion…',
                en_pause: 'Schéma en pause',
            },
            en_ligne: 'En ligne',
            bouton: 'Personnes en ligne : {{logins}}. {{etat}}',
            interrompu:
                'La connexion est coupée : cette liste peut avoir changé. Nouvelle tentative en cours.',
            schema_en_pause: {
                title: 'Schéma en direct en pause',
                description:
                    "Cet éditeur n'affiche pas la version du serveur : les modifications des autres n'y apparaissent pas. Rouvrez le projet et choisissez la version du serveur pour reprendre.",
            },
            table_supprimee: {
                title: 'Table « {{table}} » supprimée',
                description: '{{login}} vient de la supprimer du projet.',
                description_anonyme:
                    'Un autre participant vient de la supprimer du projet.',
            },
            schema_importe: {
                title: 'Schéma remplacé par un import',
                description:
                    '{{login}} vient d’importer un fichier SQL dans le projet.',
                description_anonyme:
                    'Un autre participant vient d’importer un fichier SQL dans le projet.',
            },
            roles_modifies: {
                title: 'Vos rôles ont changé',
                description:
                    'Le responsable du projet vient de modifier vos rôles.',
            },
            nouveau_responsable: {
                title: 'Vous êtes maintenant responsable du projet',
                description:
                    'Vous pouvez gérer les participants et créer des versions.',
            },
            acces_retire: {
                title: "Vous n'avez plus accès au projet",
                description:
                    'Vous ne faites plus partie des participants. Pour y revenir, demandez une invitation au responsable.',
            },
            projet_introuvable: {
                title: 'Projet introuvable',
                description: "Ce projet n'existe plus sur le serveur.",
            },
        },

        create_version_dialog: {
            title: 'Créer une version nommée',
            description:
                "Figez l'état actuel du schéma sous un nom, pour le retrouver plus tard.",
            local_changes_warning:
                "La version fige l'état enregistré sur le serveur. Les modifications faites seulement dans ce navigateur (index, commentaires, zones, notes…) n'y figurent pas.",
            name_label: 'Nom',
            name_placeholder: 'Ex. : Livraison 1.0',
            description_label: 'Description',
            description_placeholder: 'Que contient cette version ?',
            cancel: 'Annuler',
            create: 'Créer la version',
            creating: 'Création…',
            success_title: 'Version créée',
            success_description: 'Version {{numero}} :',
            field_errors: {
                required: 'Ce champ est obligatoire.',
                too_long: 'Trop long (maximum {{max}} caractères).',
                invalid_characters:
                    'Ce champ contient des caractères non autorisés.',
            },
            errors: {
                unauthorized: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    'Seul le responsable du projet peut créer une version nommée.',
                unavailable:
                    'Le serveur ne propose pas encore cette fonction, ou le projet est introuvable.',
                invalid: 'Le serveur a refusé cette version.',
                server: 'Le serveur a rencontré un problème. Réessayez plus tard.',
                network: 'Le serveur est injoignable.',
                timeout: 'Le serveur a mis trop de temps à répondre.',
                aborted: 'La demande a été annulée.',
                bad_response: "La réponse du serveur n'est pas valide.",
                config: "L'application n'est pas configurée pour joindre le serveur.",
            },
            uncertain_outcome:
                "Le résultat est incertain : consultez l'historique des versions avant de réessayer.",
        },

        discussions_panel: {
            // Césure : l'onglet est plus étroit que le mot.
            nav_label: 'Discus\u00ADsions',
            title: 'Discussions',
            title_element: 'Discussions sur {{element}}',
            show_all: 'Toutes les discussions',
            new: 'Nouvelle discussion',
            open_on_element: 'Ouvrir une discussion',
            open_on: 'Ouvrir une discussion sur {{element}}',
            see_on: 'Voir les discussions sur {{element}} ({{n}} en cours)',
            hidden_columns:
                'Discussions en cours sur des colonnes masquées : {{n}}',
            loading: 'Chargement des discussions…',
            retry: 'Réessayer',
            empty: 'Aucune discussion',
            empty_description:
                "Pour en ouvrir une, utilisez l'icône de discussion d'une table ou d'une colonne.",
            empty_element: 'Aucune discussion sur cet élément.',
            go_to_element: 'Afficher {{element}} sur le schéma',
            deleted_element: 'Élément supprimé',
            deleted_new:
                'Cet élément a été supprimé : on ne peut plus y ouvrir de discussion. Votre texte reste ici tant que le projet est ouvert.',
            status_open: 'En cours',
            status_settled: 'Réglée',
            message_count_one: '{{count}} message',
            message_count_other: '{{count}} messages',
            thread: 'Messages de la discussion',
            settled_reply:
                'Cette discussion est réglée. Rouvrez-la pour y répondre.',
            filter: 'Statut des discussions',
            filter_all: 'Toutes ({{n}})',
            filter_open: 'En cours ({{n}})',
            filter_settled: 'Réglées ({{n}})',
            empty_filter: 'Aucune discussion avec ce statut.',
            empty_version:
                "Le projet n'avait pas de discussion à la date de cette version.",
            version_hint:
                "Telles qu'elles étaient à la date de cette version, en lecture seule.",
            see_settled_on:
                'Voir les discussions sur {{element}} ({{n}} réglées)',
            settle: 'Marquer comme réglée',
            settled_by: '{{login}} a réglé la discussion',
            decision: 'Décision :',
            already_settled:
                "Quelqu'un d'autre vient de régler cette discussion. Votre texte n'a pas été envoyé.",
            reopen: 'Rouvrir la discussion',
            reopened_by: '{{login}} a rouvert la discussion',
            reason: 'Raison :',
            already_open:
                "Quelqu'un d'autre vient de rouvrir cette discussion. Votre texte n'a pas été envoyé.",
            form: {
                new_label: 'Premier message',
                new_placeholder: 'Question, remarque ou proposition…',
                new_submit: 'Ouvrir la discussion',
                reply_label: 'Votre réponse',
                reply_placeholder: 'Répondre dans ce fil…',
                reply_submit: 'Répondre',
                decision_label:
                    'Décision prise (facultative, mais recommandée)',
                decision_placeholder: 'Ce qui a été décidé, et pourquoi…',
                decision_submit: 'Marquer comme réglée',
                reason_label: 'Raison (facultative)',
                reason_placeholder: 'Pourquoi la rouvrir…',
                reason_submit: 'Rouvrir la discussion',
                cancel: 'Annuler',
                sending: 'Envoi…',
                hint: 'Ctrl ou ⌘ + Entrée pour envoyer',
                counter: '{{n}} / {{max}} caractères',
            },
            errors: {
                load_title: 'Impossible de charger les discussions.',
                send_title:
                    "Le message n'a pas été envoyé. Votre texte est conservé.",
                network:
                    "Le serveur n'a pas répondu. Vérifiez le fil avant de renvoyer un message.",
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden: "Vous n'avez pas accès à ce projet.",
                not_found: 'Le projet ou la discussion est introuvable.',
                element_introuvable:
                    "Cet élément n'existe pas ou plus sur le serveur.",
                discussion_reglee:
                    'Cette discussion vient d’être réglée. Rouvrez-la pour y répondre.',
                discussion_ouverte: 'Cette discussion est déjà ouverte.',
                validation: 'Le serveur a refusé ce message.',
                unknown: "Une erreur inattendue s'est produite.",
            },
        },

        coherence_panel: {
            nav_label: 'Vérifier',
            title: 'Cohérence du schéma',
            verify_button: 'Vérifier avec le serveur',
            verifying: 'Vérification…',
            source_server: 'Vérifié par le serveur',
            sequence: 'état n° {{n}}',
            stale: 'Le schéma a changé depuis cette vérification. Relancez-la pour la mettre à jour.',
            local_mode:
                "Hors serveur : la vérification de cohérence est faite par le serveur et n'est pas disponible ici.",
            not_checked:
                'Aucune vérification lancée. Cliquez sur « Vérifier avec le serveur » pour contrôler le schéma.',
            no_issues: 'Aucun problème détecté',
            no_issues_description:
                'Le serveur ne signale rien à corriger sur ce schéma.',
            errors: 'Erreurs ({{n}})',
            warnings: 'Avertissements ({{n}})',
            go_to_element: 'Afficher cet élément sur le schéma',
        },

        consult_version_dialog: {
            title: 'Consulter une version antérieure',
            description:
                "Choisissez une version : elle s'ouvre en lecture seule, sans modifier le schéma actuel.",
            loading: 'Chargement des versions…',
            empty: "Ce projet n'a encore aucune version.",
            retry: 'Réessayer',
            consult: 'Consulter',
            consulting: 'Ouverture…',
            close: 'Fermer',
            automatic_version: 'Version automatique',
            numbered_version: 'Version {{numero}}',
            read_only: 'Lecture seule',
            close_viewer: 'Fermer la version',
            viewer_error: 'Cette version ne peut pas être affichée.',
            errors: {
                unauthorized: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    'Seul le responsable du projet peut créer une version nommée.',
                unavailable:
                    'Cette version est introuvable, ou le serveur ne propose pas encore cette fonction.',
                invalid: 'Le serveur a refusé cette demande.',
                server: 'Le serveur a rencontré un problème. Réessayez plus tard.',
                network: 'Le serveur est injoignable.',
                timeout: 'Le serveur a mis trop de temps à répondre.',
                aborted: 'La demande a été annulée.',
                bad_response: "La réponse du serveur n'est pas valide.",
                config: "L'application n'est pas configurée pour joindre le serveur.",
            },
        },

        script_sql: {
            title: 'Exporter en SQL',
            description:
                'Le serveur génère le script de création complet et le conserve, pour que tout fichier livré soit retrouvable.',
            loading: 'Chargement…',
            manager_only:
                'Seul le responsable du projet peut exporter le schéma en SQL. Demandez-lui le script.',
            no_access: "Vous n'avez plus accès à ce projet.",
            version: 'Version à exporter',
            current_state: 'État actuel',
            current_state_hint:
                "L'état enregistré sur le serveur est d'abord conservé dans une version automatique. Les modifications faites seulement dans ce navigateur (index, notes…) n'y figurent pas.",
            dialect: 'SGBD',
            generate: 'Générer le script',
            generating: 'Génération…',
            result: 'Script généré',
            ready: 'Le script est prêt.',
            warnings: 'Avertissements',
            losses: 'Supprimé, ou risque d’être perdu',
            preview: 'Aperçu du script',
            download: 'Télécharger le fichier',
            close: 'Fermer',
            codes: {
                SCHEMA_VIDE: "Le schéma est vide : il n'y a rien à exporter.",
                SCHEMA_INCOHERENT:
                    'Le schéma est incohérent. Corrigez ces erreurs avant de générer le script :',
            },
        },

        version_workflow: {
            statuses: {
                BROUILLON: 'Brouillon',
                EN_ATTENTE: 'En attente',
                APPROUVEE: 'Approuvée',
                REFUSEE: 'Refusée',
            },
            submit: 'Soumettre à approbation',
            submit_named: 'Soumettre « {{name}} » à approbation',
            submitted_by: 'Soumise par {{login}} le {{date}}',
            submitted_toast: {
                title: 'Version soumise',
                description:
                    'Les relecteurs du projet peuvent maintenant décider.',
            },
            submit_forbidden:
                'Seul un concepteur du projet peut soumettre une version.',
            uncertain:
                'Le résultat est incertain : vérifiez le statut de la version avant de réessayer.',
            pending_count_one: '{{count}} version à relire',
            pending_count_other: '{{count}} versions à relire',
            pending_title: 'Versions à relire',
            review: 'Examiner',
            review_named: 'Examiner « {{name}} »',
            request_toast: {
                title: '{{login}} demande une approbation',
                description:
                    "Ouvrez les versions à relire, en haut de l'éditeur.",
            },
            decide: 'Décider',
            decide_named: 'Décider pour « {{name}} »',
            decide_title: 'Approuver ou refuser une version',
            decide_description:
                'Une version approuvée peut servir à générer un script de migration. Une décision ne se modifie pas.',
            decided_by: {
                APPROUVEE: 'Approuvée par {{login}} le {{date}}',
                REFUSEE: 'Refusée par {{login}} le {{date}}',
            },
            reason_shown: 'Motif :',
            compare_hint:
                'Avant de décider, vérifiez ce qui change, et surtout ce qui serait supprimé.',
            compare_with:
                'Comparer avec « {{name}} », la précédente version approuvée',
            no_previous:
                "Aucune version n'a été approuvée avant celle-ci : tout son schéma est à relire.",
            browse: 'Consulter les versions',
            reason: 'Motif',
            reason_hint: 'Obligatoire pour refuser, facultatif pour approuver.',
            reason_errors: {
                required: 'Indiquez un motif pour refuser cette version.',
                too_long: 'Le motif est trop long.',
                invalid_characters:
                    'Le motif contient des caractères interdits.',
            },
            approve: 'Approuver',
            reject: 'Refuser',
            decided_toast: {
                APPROUVEE: 'Version approuvée',
                REFUSEE: 'Version refusée',
            },
            decision_toast: {
                APPROUVEE: '{{login}} a approuvé une version',
                REFUSEE: '{{login}} a refusé une version',
                description: 'Le détail est dans la liste des versions.',
            },
            reviewer_only:
                'Seul un relecteur du projet peut approuver ou refuser une version.',
            not_pending: "Cette version n'attend plus de décision.",
            no_access: "Vous n'avez plus accès à ce projet.",
            codes: {
                STATUT_INVALIDE:
                    "Le statut de cette version a changé : cette action n'est plus possible.",
                AUCUN_RELECTEUR:
                    "Le projet n'a aucun relecteur. Demandez au responsable de donner ce rôle à un participant.",
            },
        },

        migration_script: {
            menu_item: 'Script de migration…',
            title: 'Générer un script de migration',
            description:
                "Le script fait passer une base d'une version du schéma à une autre. DraftDB ne l'exécute jamais.",
            manager_only:
                'Seul le responsable du projet peut générer un script de migration.',
            no_approved:
                "Aucune version n'est encore approuvée. Soumettez une version, puis demandez à un relecteur de l'approuver : une migration mène toujours à une version approuvée.",
            source: 'Version de départ',
            target: "Version d'arrivée",
            target_hint:
                "Seules les versions approuvées sont proposées à l'arrivée.",
            losses_title:
                'Cette migration supprime ou risque de faire perdre :',
            losses_hint:
                "Aucun script n'a encore été généré. Vérifiez cette liste avant de confirmer.",
            confirm_losses: 'Confirmer les pertes et générer',
            codes: {
                VERSION_NON_APPROUVEE:
                    "La version d'arrivée n'est pas approuvée : le script ne peut pas être généré.",
                VERSIONS_IDENTIQUES: 'Choisissez deux versions différentes.',
            },
        },

        compare_versions_dialog: {
            title: 'Comparer deux versions',
            description:
                "Choisissez deux versions, ou une version et l'état actuel. Rien n'est modifié.",
            loading: 'Chargement des versions…',
            retry: 'Réessayer',
            first_version: 'Première version',
            second_version: 'Deuxième version',
            choose_version: 'Choisir une version',
            current_state: 'État actuel',
            current_state_description:
                "L'état du projet au moment de la demande de comparaison.",
            automatic_version: 'Version automatique',
            numbered_version: 'Version {{numero}}',
            swap: 'Échanger les deux versions',
            compare: 'Comparer',
            comparing: 'Comparaison…',
            close: 'Fermer',
            reordered:
                "Les versions ont été remises dans l'ordre chronologique : la plus ancienne sert de base.",
            tab_differences: 'Différences',
            tab_description: 'Description',
            no_difference: 'Aucune différence entre ces deux versions.',
            no_description: 'Aucune description.',
            in_table: 'dans la table',
            summary: {
                added: 'Éléments ajoutés',
                removed: 'Éléments supprimés',
                changed: 'Éléments modifiés',
            },
            count: {
                none: 'aucun',
                tables_one: '{{count}} table',
                tables_other: '{{count}} tables',
                fields_one: '{{count}} colonne',
                fields_other: '{{count}} colonnes',
                indexes_one: '{{count}} index',
                indexes_other: '{{count}} index',
                relationships_one: '{{count}} relation',
                relationships_other: '{{count}} relations',
            },
            object: {
                table: 'Table',
                field: 'Colonne',
                index: 'Index',
                relationship: 'Relation',
            },
            kind: {
                added: 'ajoutée',
                removed: 'supprimée',
                changed: 'modifiée',
            },
            attributes: {
                name: 'nom',
                schema: 'schéma',
                comments: 'commentaires',
                isView: 'vue',
                type: 'type',
                primaryKey: 'clé primaire',
                unique: 'unique',
                nullable: 'nullable',
                default: 'valeur par défaut',
                characterMaximumLength: 'longueur',
                precision: 'précision',
                scale: 'échelle',
                increment: 'auto-incrément',
                collation: 'collation',
                fieldIds: 'colonnes',
                sourceTableId: 'table source',
                targetTableId: 'table cible',
                sourceFieldId: 'colonne source',
                targetFieldId: 'colonne cible',
                sourceCardinality: 'cardinalité source',
                targetCardinality: 'cardinalité cible',
            },
            errors: {
                same: 'Choisissez deux versions différentes.',
                compare_failed:
                    'Ces versions ne peuvent pas être comparées : un des schémas est illisible.',
                unauthorized: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    'Seul le responsable du projet peut créer une version nommée.',
                unavailable:
                    'Une version est introuvable, ou le serveur ne propose pas encore cette fonction.',
                invalid: 'Le serveur a refusé cette demande.',
                server: 'Le serveur a rencontré un problème. Réessayez plus tard.',
                network: 'Le serveur est injoignable.',
                timeout: 'Le serveur a mis trop de temps à répondre.',
                aborted: 'La demande a été annulée.',
                bad_response: "La réponse du serveur n'est pas valide.",
                config: "L'application n'est pas configurée pour joindre le serveur.",
            },
        },

        projet_details: {
            button: 'Détails du projet',
            title: 'Détails du projet',
            name: 'Nom',
            description: 'Description',
            no_description: 'Aucune description',
            database_type: 'Base de données',
            created_at: 'Créé le',
            updated_at: 'Dernière modification',
            tables: 'Tables',
            relationships: 'Relations',
            identifier: 'Identifiant',
        },
        api_errors: {
            connexion: {
                title: 'Connexion impossible',
                identifiants: 'Login ou mot de passe incorrect.',
                validation: 'Le serveur a refusé le login ou le mot de passe.',
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                unavailable:
                    "La connexion n'est pas disponible sur ce serveur.",
                invalid_response: 'Réponse inattendue du serveur. Réessayez.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
            mot_de_passe: {
                title: 'Impossible de changer le mot de passe',
                actuel_faux: 'Le mot de passe actuel est incorrect',
                validation: 'Le serveur a refusé le nouveau mot de passe.',
                network:
                    'Le serveur est injoignable. Si la demande est partie, le mot de passe a peut-être été changé.',
                unavailable:
                    "Le changement de mot de passe n'est pas disponible sur ce serveur.",
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
            trop_de_requetes:
                'Trop de tentatives. Réessayez dans quelques secondes.',
            compte_bloque: {
                jusqu_a:
                    "Trop d'échecs : ce compte est bloqué jusqu'à {{heure}}.",
                sans_heure:
                    "Trop d'échecs : ce compte est bloqué quelques minutes.",
            },
            inscription: {
                title: 'Impossible de créer le compte',
                validation: 'Le serveur a refusé le login ou le mot de passe.',
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion. Si la demande est partie, le compte a peut-être été créé.',
                unavailable:
                    "La création de compte n'est pas disponible sur ce serveur.",
                invalid_response:
                    'Réponse inattendue du serveur. Le compte a peut-être été créé.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
            table: {
                title: "Impossible d'ajouter la table",
                warnings_title: 'Table ajoutée avec un avertissement',
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden:
                    'Seul un concepteur du projet peut modifier le schéma',
                not_found: 'Projet introuvable',
                validation: 'La table a été refusée par le serveur',
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
            },
            import: {
                title: "Impossible d'importer le dump",
                unauthenticated:
                    "Votre session a expiré. Reconnectez-vous. Rien n'a été enregistré.",
                forbidden:
                    'Seul le responsable du projet peut importer un dump.',
                not_found: "Projet introuvable. Rien n'a été enregistré.",
                too_large:
                    "Le fichier est trop volumineux pour le serveur. Rien n'a été enregistré.",
                main_detenue:
                    "Quelqu'un d'autre a la main : le schéma est en lecture seule. Rien n'a été enregistré.",
                validation:
                    "Le serveur a refusé le schéma importé. Rien n'a été enregistré.",
                network:
                    "Le serveur est injoignable. Vérifiez votre connexion. Rien n'a été enregistré.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été enregistré. Réessayez.",
            },
            table_delete: {
                title: 'Impossible de supprimer la table',
                confirm_title: 'Supprimer la table « {{name}} » ?',
                confirm_description:
                    'La table et ses colonnes seront retirées du schéma. Liens concernés :',
                foreign_keys: 'Clés étrangères',
                indexes: 'Index',
                no_links:
                    'Aucune clé étrangère ni aucun index ne touche cette table.',
                confirm_action: 'Supprimer',
                cancel: 'Annuler',
                unauthenticated:
                    'Vous devez être connecté pour supprimer une table.',
                forbidden:
                    'Seul un concepteur du projet peut modifier le schéma.',
                not_found: "Table ou projet introuvable. Rien n'a été modifié.",
                validation:
                    "La demande a été refusée par le serveur. Rien n'a été modifié.",
                network: "Le serveur est injoignable. Rien n'a été modifié.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été modifié.",
            },
            table_update: {
                title: 'Impossible de modifier la table',
                warnings_title:
                    'Modification enregistrée avec un avertissement',
                confirm_title: 'Supprimer la colonne « {{name}} » ?',
                confirm_description:
                    'La colonne sera retirée de la table « {{table}} ». Liens concernés :',
                confirm_action: 'Supprimer',
                cancel: 'Annuler',
                unauthenticated:
                    "Vous devez être connecté pour modifier le schéma. Rien n'a été modifié.",
                forbidden:
                    "Seul un concepteur du projet peut modifier le schéma. Rien n'a été modifié.",
                not_found:
                    "Table ou colonne introuvable. Elle a peut-être été supprimée par quelqu'un d'autre. Rien n'a été modifié.",
                validation:
                    "La modification a été refusée par le serveur. Rien n'a été modifié.",
                network: "Le serveur est injoignable. Rien n'a été modifié.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été modifié.",
            },
            coherence: {
                title: 'Impossible de vérifier la cohérence avec le serveur',
                unauthenticated:
                    'Vous devez être connecté pour lancer la vérification.',
                forbidden: "Vous n'avez pas accès à ce projet.",
                network: 'Le serveur est injoignable.',
                unknown: "Une erreur inattendue s'est produite.",
            },
            relation_create: {
                title: 'Impossible de relier les tables',
                warnings_title: 'Relation ajoutée avec un avertissement',
                unauthenticated:
                    "Vous devez être connecté pour modifier le schéma. Rien n'a été modifié.",
                forbidden:
                    "Seul un concepteur du projet peut modifier le schéma. Rien n'a été modifié.",
                validation:
                    "La relation a été refusée par le serveur. Rien n'a été modifié.",
                network: "Le serveur est injoignable. Rien n'a été modifié.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été modifié.",
            },
            relation_update: {
                title: 'Impossible de modifier la relation',
                warnings_title: 'Relation modifiée avec un avertissement',
                unauthenticated:
                    "Vous devez être connecté pour modifier le schéma. Rien n'a été modifié.",
                forbidden:
                    "Seul un concepteur du projet peut modifier le schéma. Rien n'a été modifié.",
                not_found:
                    "La relation n'existe plus sur le serveur. Elle a été retirée de l'éditeur.",
                validation:
                    "Le changement a été refusé par le serveur. Rien n'a été modifié.",
                network: "Le serveur est injoignable. Rien n'a été modifié.",
                unavailable:
                    "Le serveur ne permet pas encore de modifier une relation. Rien n'a été modifié.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été modifié.",
            },
            relation_delete: {
                title: 'Impossible de supprimer la relation',
                unauthenticated:
                    "Vous devez être connecté pour modifier le schéma. Rien n'a été modifié.",
                forbidden:
                    "Seul un concepteur du projet peut modifier le schéma. Rien n'a été modifié.",
                network: "Le serveur est injoignable. Rien n'a été modifié.",
                unavailable:
                    "Le serveur ne permet pas encore de supprimer une relation. Rien n'a été modifié.",
                unknown:
                    "Une erreur inattendue s'est produite. Rien n'a été modifié.",
            },
            projet: {
                title: 'Impossible de créer le projet',
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                validation: 'Le projet a été refusé par le serveur',
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
                local_storage:
                    "Le projet a été créé sur le serveur mais n'a pas pu être enregistré dans ce navigateur. Réessayez.",
            },
            projet_open: {
                title_unauthenticated:
                    "Impossible d'ouvrir le projet : non connecté",
                title_forbidden: "Impossible d'ouvrir le projet : accès refusé",
                title_not_found: "Impossible d'ouvrir le projet : introuvable",
                title_network: 'Serveur injoignable',
                title_server: 'Erreur du serveur',
                title_unknown: "Impossible d'ouvrir le projet",
                unauthenticated: 'Votre session a expiré. Reconnectez-vous.',
                forbidden: 'Vous ne participez pas à ce projet.',
                not_found: "Ce projet n'existe pas ou a été supprimé.",
                network:
                    'Le serveur est injoignable. Vérifiez votre connexion.',
                server: "Le serveur n'a pas pu charger le projet. Réessayez plus tard.",
                unknown: "Une erreur inattendue s'est produite. Réessayez.",
                offline_local_copy:
                    'Votre copie locale est ouverte ; elle peut différer de la version du serveur.',
            },
        },
    },
};

export const frMetadata: LanguageMetadata = {
    name: 'French',
    nativeName: 'Français',
    code: 'fr',
};
