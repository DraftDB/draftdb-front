import type { LanguageMetadata } from '../types';

export const en = {
    translation: {
        editor_sidebar: {
            new_diagram: 'New',
            browse: 'Open',
            tables: 'Tables',
            refs: 'Refs',
            dependencies: 'Dependencies',
            custom_types: 'Custom Types',
            visuals: 'Visuals',
        },
        menu: {
            actions: {
                actions: 'Actions',
                new: 'New...',
                browse: 'All Databases...',
                create_version: 'Create a named version…',
                consult_version: 'Browse a previous version…',
                compare_versions: 'Compare two versions…',
                save: 'Save',
                import: 'Import',
                export_sql: 'Export SQL',
                export_as: 'Export as',
                delete_diagram: 'Delete',
            },
            edit: {
                edit: 'Edit',
                undo: 'Undo',
                redo: 'Redo',
                clear: 'Clear',
            },
            view: {
                view: 'View',
                show_sidebar: 'Show Sidebar',
                hide_sidebar: 'Hide Sidebar',
                hide_cardinality: 'Hide Cardinality',
                show_cardinality: 'Show Cardinality',
                hide_field_attributes: 'Hide Field Attributes',
                show_field_attributes: 'Show Field Attributes',
                zoom_on_scroll: 'Zoom on Scroll',
                show_views: 'Database Views',
                theme: 'Theme',
                show_dependencies: 'Show Dependencies',
                hide_dependencies: 'Hide Dependencies',
                show_minimap: 'Show Mini Map',
                hide_minimap: 'Hide Mini Map',
            },
            backup: {
                backup: 'Backup',
                export_diagram: 'Export Diagram',
                restore_diagram: 'Restore Diagram',
            },
            help: {
                help: 'Help',
                docs_website: 'Docs',
                join_discord: 'Join us on Discord',
            },
        },

        delete_diagram_alert: {
            title: 'Delete Diagram',
            description:
                'This action cannot be undone. This will permanently delete the diagram.',
            cancel: 'Cancel',
            delete: 'Delete',
        },

        clear_diagram_alert: {
            title: 'Clear Diagram',
            description:
                'This action cannot be undone. This will permanently delete all the data in the diagram.',
            cancel: 'Cancel',
            clear: 'Clear',
        },

        reorder_diagram_alert: {
            title: 'Auto Arrange Diagram',
            description:
                'This action will rearrange all tables in the diagram. Do you want to continue?',
            reorder: 'Auto Arrange',
            cancel: 'Cancel',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Copy failed',
                description: 'Clipboard not supported.',
            },
            failed: {
                title: 'Copy failed',
                description: 'Something went wrong. Please try again.',
            },
        },

        theme: {
            system: 'System',
            light: 'Light',
            dark: 'Dark',
        },

        zoom: {
            on: 'On',
            off: 'Off',
        },

        last_saved: 'Last saved',
        saved: 'Saved',
        loading_diagram: 'Loading diagram...',
        deselect_all: 'Deselect All',
        select_all: 'Select All',
        clear: 'Clear',
        show_more: 'Show More',
        show_less: 'Show Less',
        copy_to_clipboard: 'Copy to Clipboard',
        copied: 'Copied!',

        side_panel: {
            view_all_options: 'View all Options...',
            tables_section: {
                tables: 'Tables',
                add_table: 'Add Table',
                add_view: 'Add View',
                filter: 'Filter',
                collapse: 'Collapse All',
                clear: 'Clear Filter',
                no_results: 'No tables found matching your filter.',
                show_list: 'Show Table List',
                show_dbml: 'Show DBML Editor',
                all_hidden: 'All tables are hidden',
                show_all: 'Show all',

                table: {
                    fields: 'Fields',
                    nullable: 'Nullable?',
                    primary_key: 'Primary Key',
                    indexes: 'Indexes',
                    check_constraints: 'Check Constraints',
                    comments: 'Comments',
                    no_comments: 'No comments',
                    add_field: 'Add Field',
                    add_index: 'Add Index',
                    add_check: 'Add Check',
                    index_select_fields: 'Select fields',
                    no_types_found: 'No types found',
                    field_name: 'Name',
                    field_name_empty: 'The field name cannot be empty',
                    field_type: 'Type',
                    field_actions: {
                        title: 'Field Attributes',
                        unique: 'Unique',
                        auto_increment: 'Auto Increment',
                        character_length: 'Max Length',
                        precision: 'Precision',
                        scale: 'Scale',
                        comments: 'Comments',
                        no_comments: 'No comments',
                        default_value: 'Default Value',
                        no_default: 'No default',
                        delete_field: 'Delete Field',
                    },
                    index_actions: {
                        title: 'Index Attributes',
                        name: 'Name',
                        unique: 'Unique',
                        index_type: 'Index Type',
                        delete_index: 'Delete Index',
                    },
                    check_constraint_actions: {
                        title: 'Check Constraint',
                        expression: 'Expression',
                        delete: 'Delete Check Constraint',
                    },
                    table_actions: {
                        title: 'Table Actions',
                        change_schema: 'Change Schema',
                        add_field: 'Add Field',
                        add_index: 'Add Index',
                        duplicate_table: 'Duplicate Table',
                        delete_table: 'Delete Table',
                    },
                },
                empty_state: {
                    title: 'No tables',
                    description: 'Create a table to get started',
                },
            },
            refs_section: {
                refs: 'Refs',
                filter: 'Filter',
                collapse: 'Collapse All',
                add_relationship: 'Add Relationship',
                relationships: 'Relationships',
                dependencies: 'Dependencies',
                relationship: {
                    relationship: 'Relationship',
                    primary: 'Primary Table',
                    foreign: 'Related Table',
                    cardinality: 'Cardinality',
                    delete_relationship: 'Delete',
                    switch_tables: 'Switch Tables',
                    relationship_actions: {
                        title: 'Actions',
                        delete_relationship: 'Delete',
                    },
                },
                dependency: {
                    dependency: 'Dependency',
                    table: 'Table',
                    dependent_table: 'Dependent View',
                    delete_dependency: 'Delete',
                    dependency_actions: {
                        title: 'Actions',
                        delete_dependency: 'Delete',
                    },
                },
                empty_state: {
                    title: 'No relationships',
                    description: 'Create a relationship to get started',
                },
            },

            areas_section: {
                areas: 'Areas',
                add_area: 'Add Area',
                filter: 'Filter',
                clear: 'Clear Filter',
                no_results: 'No areas found matching your filter.',

                area: {
                    area_actions: {
                        title: 'Area Actions',
                        edit_name: 'Edit Name',
                        delete_area: 'Delete Area',
                    },
                },
                empty_state: {
                    title: 'No areas',
                    description: 'Create an area to get started',
                },
            },

            visuals_section: {
                visuals: 'Visuals',
                tabs: {
                    areas: 'Areas',
                    notes: 'Notes',
                },
            },

            notes_section: {
                filter: 'Filter',
                add_note: 'Add Note',
                no_results: 'No notes found',
                clear: 'Clear Filter',
                empty_state: {
                    title: 'No Notes',
                    description:
                        'Create a note to add text annotations on the canvas',
                },
                note: {
                    empty_note: 'Empty note',
                    note_actions: {
                        title: 'Note Actions',
                        edit_content: 'Edit Content',
                        delete_note: 'Delete Note',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Custom Types',
                filter: 'Filter',
                clear: 'Clear Filter',
                no_results: 'No custom types found matching your filter.',
                new_type: 'New Type',
                empty_state: {
                    title: 'No custom types',
                    description:
                        'Custom types will appear here when they are available in your database',
                },
                custom_type: {
                    kind: 'Kind',
                    enum_values: 'Enum Values',
                    composite_fields: 'Fields',
                    no_fields: 'No fields defined',
                    no_values: 'No enum values defined',
                    field_name_placeholder: 'Field name',
                    field_type_placeholder: 'Select type',
                    add_field: 'Add Field',
                    no_fields_tooltip: 'No fields defined for this custom type',
                    custom_type_actions: {
                        title: 'Actions',
                        highlight_fields: 'Highlight Fields',
                        clear_field_highlight: 'Clear Highlight',
                        delete_custom_type: 'Delete',
                    },
                    delete_custom_type: 'Delete Type',
                },
            },
        },

        toolbar: {
            zoom_in: 'Zoom In',
            zoom_out: 'Zoom Out',
            save: 'Save',
            show_all: 'Show All',
            undo: 'Undo',
            redo: 'Redo',
            reorder_diagram: 'Auto Arrange Diagram',
            highlight_overlapping_tables: 'Highlight Overlapping Tables',
            clear_custom_type_highlight: 'Clear highlight for "{{typeName}}"',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            filter: 'Filter Tables',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'What is your Database?',
                description:
                    'Each database has its own unique features and capabilities.',
                check_examples_long: 'Check Examples',
                check_examples_short: 'Examples',
            },

            import_database: {
                title: 'Import your Database',
                database_edition: 'Database Edition:',
                step_1: 'Run this script in your database:',
                step_2: 'Paste the script result into this modal →',
                script_results_placeholder: 'Script results here...',
                ssms_instructions: {
                    button_text: 'SSMS Instructions',
                    title: 'Instructions',
                    step_1: 'Go to Tools > Options > Query Results > SQL Server.',
                    step_2: 'If you\'re using "Results to Grid," change the Maximum Characters Retrieved for Non-XML data (set to 9999999).',
                },
                instructions_link: 'Need help? Watch how',
                check_script_result: 'Check Script Result',
            },

            cancel: 'Cancel',
            import_from_file: 'Import from File',
            back: 'Back',
            empty_diagram: 'Empty database',
            continue: 'Continue',
            import: 'Import',
        },

        open_diagram_dialog: {
            title: 'Open Database',
            description: 'Select a diagram to open from the list below.',
            table_columns: {
                name: 'Name',
                created_at: 'Created at',
                last_modified: 'Last modified',
                tables_count: 'Tables',
            },
            cancel: 'Cancel',
            open: 'Open',
            new_database: 'New Database',

            diagram_actions: {
                open: 'Open',
                duplicate: 'Duplicate',
                delete: 'Delete',
            },
        },

        export_sql_dialog: {
            title: 'Export SQL',
            description:
                'Export your diagram schema to {{databaseType}} script',
            close: 'Close',
            error: {
                message: 'Error generating SQL script. Please try again later.',
            },
        },

        create_relationship_dialog: {
            title: 'Create Relationship',
            primary_table: 'Primary Table',
            primary_field: 'Primary Field',
            referenced_table: 'Referenced Table',
            referenced_field: 'Referenced Field',
            primary_table_placeholder: 'Select table',
            primary_field_placeholder: 'Select field',
            referenced_table_placeholder: 'Select table',
            referenced_field_placeholder: 'Select field',
            no_tables_found: 'No tables found',
            no_fields_found: 'No fields found',
            create: 'Create',
            cancel: 'Cancel',
        },

        import_database_dialog: {
            title: 'Import to Current Diagram',
            override_alert: {
                title: 'Import Database',
                content: {
                    alert: 'Importing this diagram will affect existing tables and relationships.',
                    new_tables:
                        '<bold>{{newTablesNumber}}</bold> new tables will be added.',
                    new_relationships:
                        '<bold>{{newRelationshipsNumber}}</bold> new relationships will be created.',
                    tables_override:
                        '<bold>{{tablesOverrideNumber}}</bold> tables will be overwritten.',
                    proceed: 'Do you want to proceed?',
                },
                import: 'Import',
                cancel: 'Cancel',
            },
        },

        export_image_dialog: {
            title: 'Export Image',
            description: 'Choose the scale factor for export:',
            scale_1x: '1x (Low Quality)',
            scale_2x: '2x (Normal Quality)',
            scale_4x: '4x (Best Quality)',
            cancel: 'Cancel',
            export: 'Export',
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
        },

        new_table_schema_dialog: {
            title: 'Select Schema',
            description:
                'Multiple schemas are currently displayed. Select one for the new table.',
            cancel: 'Cancel',
            confirm: 'Confirm',
        },

        update_table_schema_dialog: {
            title: 'Change Schema',
            description: 'Update table "{{tableName}}" schema',
            cancel: 'Cancel',
            confirm: 'Change',
        },

        create_table_schema_dialog: {
            title: 'Create New Schema',
            description:
                'No schemas exist yet. Create your first schema to organize your tables.',
            create: 'Create',
            cancel: 'Cancel',
        },

        star_us_dialog: {
            title: 'Help us improve!',
            description:
                "Would you like to star us on GitHub? It's just a click away!",
            close: 'Not now',
            confirm: 'Of course!',
        },
        export_diagram_dialog: {
            title: 'Export Diagram',
            description: 'Choose the format for export:',
            format_json: 'JSON',
            cancel: 'Cancel',
            export: 'Export',
            error: {
                title: 'Error exporting diagram',
                description: 'Something went wrong. Please try again.',
            },
        },

        import_diagram_dialog: {
            title: 'Import Diagram',
            description: 'Import a diagram from a JSON file.',
            cancel: 'Cancel',
            import: 'Import',
            error: {
                title: 'Error importing diagram',
                description:
                    'The diagram JSON is invalid. Please check the JSON and try again.',
            },
        },

        import_dbml_dialog: {
            example_title: 'Import Example DBML',
            title: 'Import DBML',
            description: 'Import a database schema from DBML format.',
            import: 'Import',
            cancel: 'Cancel',
            skip_and_empty: 'Skip & Empty',
            show_example: 'Show Example',
            error: {
                title: 'Error importing DBML',
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: 'One to One',
            one_to_many: 'One to Many',
            many_to_one: 'Many to One',
            many_to_many: 'Many to Many',
        },

        canvas_context_menu: {
            new_table: 'New Table',
            new_view: 'New View',
            new_relationship: 'New Relationship',
            new_area: 'New Area',
            new_note: 'New Note',
        },

        table_node_context_menu: {
            edit_table: 'Edit Table',
            duplicate_table: 'Duplicate Table',
            delete_table: 'Delete Table',
            add_relationship: 'Add Relationship',
        },

        canvas: {
            all_tables_hidden: 'All tables are hidden',
            show_all_tables: 'Show all',
        },

        canvas_filter: {
            title: 'Filter Tables',
            search_placeholder: 'Search tables...',
            group_by_schema: 'Group by Schema',
            group_by_area: 'Group by Area',
            no_tables_found: 'No tables found',
            empty_diagram_description: 'Create a table to get started',
            no_tables_description: 'Try adjusting your search or filter',
            clear_filter: 'Clear filter',
        },

        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'Double-click to edit',
        },

        language_select: {
            change_language: 'Language',
        },

        on: 'On',
        off: 'Off',

        table_name_dialog: {
            table_title: 'Name the table',
            view_title: 'Name the view',
            description:
                'Choose a name before the table is sent to the server.',
            label: 'Name',
            confirm: 'Create',
            cancel: 'Cancel',
            errors: {
                empty: 'The name cannot be empty',
                too_long: 'The name cannot exceed {{max}} characters',
                taken: 'A table with this name already exists in this schema',
            },
        },

        import_dump_dialog: {
            menu_item: 'SQL dump (server)',
            title: 'Import a SQL dump',
            description:
                'Choose a .sql file. It is analyzed in your browser: only the resulting schema and a report of the statements that could not be translated are sent to the server, never the file itself.',
            dialect: 'SQL dialect',
            dialect_placeholder: 'Choose a dialect',
            dialect_required:
                'Choose the dialect of the dump before importing.',
            parse_error_title: 'Unreadable SQL file',
            parse_error_description:
                'The file could not be analyzed. Nothing was sent. Choose another file or check the dialect.',
            no_tables: 'No table was found in this file. Nothing was sent.',
            confirm_title: 'Replace the current schema?',
            confirm_description:
                'The project already contains {{count}} table(s). Importing replaces them: the previous state is logically deleted and remains in the history.',
            confirm_description_unknown:
                'The project already contains a schema. Importing replaces it: the previous state is logically deleted and remains in the history.',
            replace: 'Replace',
            cancel: 'Cancel',
            import: 'Import',
            close: 'Close',
            success_title: 'Dump imported',
            success_description:
                '{{count}} element(s) created (import no. {{sequence}}).',
            report_title: 'Statements not imported',
            report_empty: 'All statements were translated.',
            report_summary: '{{count}} statement(s) could not be translated.',
            report_line: 'Line',
            report_type: 'Type',
            report_reason: 'Reason',
            report_truncated:
                'Showing the first {{shown}} of {{total}} entries.',
            local_update_error_title:
                'Imported on the server, not displayed here',
            local_update_error:
                'The dump was saved on the server, but the diagram could not be refreshed in this window. Reload the page to display the imported schema; do not import the file again.',
        },

        inscription_page: {
            title: 'Create an account',
            description: 'Choose a login and a password.',
            login_label: 'Login',
            password_label: 'Password',
            password_hint: 'At least {{min}} characters.',
            confirmation_label: 'Confirm password',
            submit: 'Create account',
            submitting: 'Creating…',
            has_account: 'Already have an account?',
            sign_in: 'Sign in',
            errors: {
                login: {
                    required: 'The login is required',
                    too_long: 'The login cannot exceed {{max}} characters',
                },
                mot_de_passe: {
                    required: 'The password is required',
                    too_short:
                        'The password must be at least {{min}} characters long',
                    too_long: 'The password cannot exceed {{max}} characters',
                },
                confirmation_mot_de_passe: {
                    required: 'Please confirm the password',
                    mismatch: 'The two passwords do not match',
                },
            },
        },

        connexion_page: {
            title: 'Sign in',
            description: 'Enter your login and password.',
            login_label: 'Login',
            password_label: 'Password',
            submit: 'Sign in',
            submitting: 'Signing in…',
            no_account: 'No account yet?',
            create_account: 'Create an account',
            expired: 'Your session has expired. Sign in again to continue.',
            not_closed_title: 'Sign-out incomplete',
            not_closed_description:
                'You are signed out of this page, but the server did not respond: your connection is still open there. On a shared computer, try again before leaving.',
            not_closed_retry: 'Try signing out again',
        },

        compte_page: {
            title: 'My account',
            password_title: 'Change password',
            password_description:
                'Your connections on other devices will be closed.',
            current_label: 'Current password',
            new_label: 'New password',
            confirmation_label: 'Confirm new password',
            submit: 'Change password',
            submitting: 'Changing…',
            success:
                'Password changed. Your other connections have been closed.',
            errors: {
                mot_de_passe_actuel: {
                    required: 'The current password is required',
                    too_long: 'The password cannot exceed {{max}} characters',
                },
                nouveau_mot_de_passe: {
                    required: 'The new password is required',
                    too_short:
                        'The password must be at least {{min}} characters long',
                    too_long: 'The password cannot exceed {{max}} characters',
                    same: 'The new password must be different from the current one',
                },
                confirmation_mot_de_passe: {
                    required: 'Please confirm the new password',
                    mismatch: 'The two passwords do not match',
                },
            },
        },

        compte_menu: {
            label: 'Account of {{login}}',
            projets: 'My projects',
            compte: 'My account',
            sign_out: 'Sign out',
        },

        auth_guard: {
            loading: 'Checking your connection…',
            unreachable_title: 'Server unreachable',
            unreachable_description:
                'Your connection could not be checked. You have not been signed out.',
            retry: 'Retry',
        },

        projets_page: {
            title: 'My projects',
            connected_as: 'Signed in as {{login}}',
            new_project: 'New project',
            loading: 'Loading projects…',
            created_on: 'Created on {{date}}',
            empty_title: 'No projects',
            empty_description:
                'Create a project. Those a manager invites you to will also appear here.',
            roles: {
                responsable: 'Manager',
                concepteur: 'Designer',
                relecteur: 'Reviewer',
            },
            error_title: 'Unable to load your projects',
            errors: {
                network: 'The server is unreachable. Check your connection.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
        },

        new_project_form: {
            title: 'New project',
            description:
                'Name your project. The database dialect is not required.',
            name_label: 'Name',
            name_placeholder: 'My project',
            description_label: 'Description (optional)',
            description_placeholder: 'What is this project about?',
            create: 'Create project',
            creating: 'Creating…',
            cancel: 'Cancel',
            errors: {
                required: 'The name cannot be empty',
                name_too_long: 'The name cannot exceed {{max}} characters',
                description_too_long:
                    'The description cannot exceed {{max}} characters',
            },
        },

        projet_conflict_dialog: {
            title: 'Your local copy differs from the server',
            description:
                'The project "{{name}}" stored in this browser does not match the version on the server. Which version do you want to open?',
            use_server: 'Use the server version',
            keep_local: 'Keep my local version',
        },

        invite_participant_dialog: {
            description:
                'Enter the exact login of the person. They get access to the project right away.',
            login_label: 'Login',
            roles_label: 'Roles',
            roles_help: {
                concepteur: 'Can edit the schema.',
                relecteur: 'Can approve or reject a version.',
            },
            invite: 'Invite',
            inviting: 'Inviting…',
            added: 'Participant added: {{login}}',
            field_errors: {
                login_required: 'Enter the login of the person.',
                login_too_long: 'The login cannot exceed {{max}} characters.',
            },
            errors: {
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden: 'Only the project manager can invite a participant.',
                utilisateur_inconnu: 'This login does not match any account.',
                not_found:
                    'The project cannot be found, or the server does not offer this function yet.',
                deja_participant:
                    'This person is already a participant of the project.',
                aucun_role: 'Choose at least one role.',
                validation: 'The server refused this invitation.',
                network:
                    'The server did not respond. The invitation may have been saved: you can try again, a person who was already added will not be added twice.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
        },

        participants_dialog: {
            menu_item: 'Participants…',
            title: 'Participants',
            description: 'The people who have access to this project.',
            vous: '(you)',
            loading: 'Loading participants…',
            retry: 'Try again',
            close: 'Close',
            role_de: '{{role}}: {{login}}',
            dernier_role: 'At least one role is required.',
            actions_de: 'Actions for {{login}}',
            cancel: 'Cancel',
            retirer: {
                action: 'Remove from project',
                title: 'Remove {{login}} from the project?',
                description:
                    'This person will immediately lose access to the project. Their contributions are kept, and you can invite them again.',
            },
            transmettre: {
                action: 'Transfer the project manager role',
                title: 'Transfer the project manager role to {{login}}?',
                description:
                    'You will no longer be able to manage participants or create versions. You will remain a designer on the project.',
            },
            errors: {
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden:
                    "You don't have, or no longer have, the required rights on this project.",
                participant_introuvable:
                    'This person is no longer a participant in the project.',
                responsable_non_retirable:
                    "The project manager can't be removed: transfer the role first.",
                not_found: 'The project could not be found.',
                validation: 'The server rejected this change.',
                network: "The server didn't respond. Try again in a moment.",
                unknown: 'An unexpected error occurred. Try again.',
            },
        },

        prise_de_main: {
            etats: {
                libre: 'Control is free',
                moi: 'You have control',
                autre: '{{login}} has control',
            },
            demandes_en_attente_one: '{{count}} pending request',
            demandes_en_attente_other: '{{count}} pending requests',
            aide: {
                libre: 'Everyone edits the schema according to their roles. Take control to be the only one editing it.',
                moi: 'Only you can edit the schema. Give control back when you are done.',
                autre: 'You cannot edit the schema until it is given back.',
            },
            demander: 'Request control',
            prendre: 'Take control',
            rendre: 'Give control back',
            retirer: 'Remove control',
            attente: "Your request is waiting for the manager's answer.",
            annuler: 'Cancel my request',
            demandes: 'Requests',
            accepter: 'Accept',
            accepter_de: 'Give control to {{login}}',
            refuser: 'Decline',
            refuser_de: 'Decline the request from {{login}}',
            obtenue: {
                title: 'You have control',
                description:
                    'Only you can edit the schema. Give control back when you are done.',
            },
            prise: {
                title: '{{login}} has control',
                description: 'The schema is read-only until it is given back.',
            },
            demande: {
                title: '{{login}} is requesting control',
                description:
                    'Answer with the hand button at the top of the editor.',
            },
            perdue: {
                title: 'You no longer have control',
                description:
                    'The manager removed it, or you were disconnected for too long.',
            },
            refusee: {
                title: 'Request declined',
                description: 'The manager did not give you control.',
            },
            erreurs: {
                title: 'Action not possible',
                deja_change:
                    'The situation just changed. Check who has control, then try again.',
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden: 'Your roles do not allow this.',
                network: 'The server is unreachable. Check your connection.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
        },

        temps_reel: {
            etats: {
                connexion: 'Connecting…',
                en_direct: 'Live',
                reconnexion: 'Reconnecting…',
                en_pause: 'Schema paused',
            },
            en_ligne: 'Online',
            bouton: 'People online: {{logins}}. {{etat}}',
            interrompu:
                'The connection is down: this list may have changed. Trying again.',
            schema_en_pause: {
                title: 'Live schema paused',
                description:
                    "This editor is not showing the server version, so other people's changes do not appear. Reopen the project and choose the server version to resume.",
            },
            table_supprimee: {
                title: 'Table "{{table}}" deleted',
                description: '{{login}} just deleted it from the project.',
                description_anonyme:
                    'Another participant just deleted it from the project.',
            },
            schema_importe: {
                title: 'Schema replaced by an import',
                description:
                    '{{login}} just imported a SQL file into the project.',
                description_anonyme:
                    'Another participant just imported a SQL file into the project.',
            },
            roles_modifies: {
                title: 'Your roles have changed',
                description: 'The project manager has just changed your roles.',
            },
            nouveau_responsable: {
                title: 'You are now the project manager',
                description:
                    'You can manage the participants and create versions.',
            },
            acces_retire: {
                title: 'You no longer have access to the project',
                description:
                    'You are no longer a participant. To come back, ask the manager for an invitation.',
            },
            projet_introuvable: {
                title: 'Project not found',
                description: 'This project no longer exists on the server.',
            },
        },

        create_version_dialog: {
            title: 'Create a named version',
            description:
                'Freeze the current state of the schema under a name, to find it again later.',
            local_changes_warning:
                'The version freezes the state saved on the server. Changes made only in this browser (indexes, comments, areas, notes…) are not included.',
            name_label: 'Name',
            name_placeholder: 'e.g. Release 1.0',
            description_label: 'Description',
            description_placeholder: 'What does this version contain?',
            cancel: 'Cancel',
            create: 'Create the version',
            creating: 'Creating…',
            success_title: 'Version created',
            success_description: 'Version {{numero}}:',
            field_errors: {
                required: 'This field is required.',
                too_long: 'Too long (maximum {{max}} characters).',
                invalid_characters:
                    'This field contains characters that are not allowed.',
            },
            errors: {
                unauthorized: 'Your session has expired. Sign in again.',
                forbidden:
                    'Only the project manager can create a named version.',
                unavailable:
                    'The server does not offer this function yet, or the project cannot be found.',
                invalid: 'The server refused this version.',
                server: 'The server had a problem. Try again later.',
                network: 'The server cannot be reached.',
                timeout: 'The server took too long to answer.',
                aborted: 'The request was cancelled.',
                bad_response: 'The server answer is not valid.',
                config: 'The application is not set up to reach the server.',
            },
            uncertain_outcome:
                'The result is uncertain: check the version history before trying again.',
        },

        discussions_panel: {
            // Soft hyphen: the tab is narrower than the word.
            nav_label: 'Discus\u00ADsions',
            title: 'Discussions',
            title_element: 'Discussions about {{element}}',
            show_all: 'All discussions',
            new: 'New discussion',
            open_on_element: 'Start a discussion',
            open_on: 'Start a discussion about {{element}}',
            see_on: 'See the discussions about {{element}} ({{n}} open)',
            hidden_columns: 'Open discussions on hidden columns: {{n}}',
            loading: 'Loading discussions…',
            retry: 'Retry',
            empty: 'No discussions',
            empty_description:
                'To start one, use the discussion icon of a table or column.',
            empty_element: 'No discussions about this element.',
            go_to_element: 'Show {{element}} on the diagram',
            deleted_element: 'Deleted element',
            deleted_new:
                'This element was deleted: no new discussion can be started on it. Your text stays here while the project is open.',
            status_open: 'Open',
            status_settled: 'Settled',
            message_count_one: '{{count}} message',
            message_count_other: '{{count}} messages',
            thread: 'Discussion messages',
            settled_reply: 'This discussion is settled. Reopen it to reply.',
            filter: 'Discussion status',
            filter_all: 'All ({{n}})',
            filter_open: 'Open ({{n}})',
            filter_settled: 'Settled ({{n}})',
            empty_filter: 'No discussions with this status.',
            empty_version:
                'The project had no discussions at the date of this version.',
            version_hint:
                'As they were at the date of this version, read-only.',
            see_settled_on:
                'See the discussions about {{element}} ({{n}} settled)',
            settle: 'Mark as settled',
            settled_by: '{{login}} settled the discussion',
            decision: 'Decision:',
            already_settled:
                'Someone else just settled this discussion. Your text was not sent.',
            reopen: 'Reopen the discussion',
            reopened_by: '{{login}} reopened the discussion',
            reason: 'Reason:',
            already_open:
                'Someone else just reopened this discussion. Your text was not sent.',
            form: {
                new_label: 'First message',
                new_placeholder: 'Question, remark or suggestion…',
                new_submit: 'Start the discussion',
                reply_label: 'Your reply',
                reply_placeholder: 'Reply in this thread…',
                reply_submit: 'Reply',
                decision_label: 'Decision made (optional, but recommended)',
                decision_placeholder: 'What was decided, and why…',
                decision_submit: 'Mark as settled',
                reason_label: 'Reason (optional)',
                reason_placeholder: 'Why reopen it…',
                reason_submit: 'Reopen the discussion',
                cancel: 'Cancel',
                sending: 'Sending…',
                hint: 'Ctrl or ⌘ + Enter to send',
                counter: '{{n}} / {{max}} characters',
            },
            errors: {
                load_title: 'Discussions could not be loaded.',
                send_title: 'The message was not sent. Your text is kept.',
                network:
                    'The server did not respond. Check the thread before sending a message again.',
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden: 'You do not have access to this project.',
                not_found: 'The project or discussion could not be found.',
                element_introuvable:
                    'This element does not exist on the server, or no longer does.',
                discussion_reglee:
                    'This discussion was just settled. Reopen it to reply.',
                discussion_ouverte: 'This discussion is already open.',
                validation: 'The server refused this message.',
                unknown: 'An unexpected error occurred.',
            },
        },

        coherence_panel: {
            nav_label: 'Check',
            title: 'Schema consistency',
            verify_button: 'Check with the server',
            verifying: 'Checking…',
            source_server: 'Checked by the server',
            sequence: 'state no. {{n}}',
            stale: 'The schema has changed since this check. Run it again to update it.',
            local_mode:
                'Offline: the consistency check is done by the server and is not available here.',
            not_checked:
                'No check has been run. Click "Check with the server" to check the schema.',
            no_issues: 'No issue found',
            no_issues_description:
                'The server reports nothing to fix on this schema.',
            errors: 'Errors ({{n}})',
            warnings: 'Warnings ({{n}})',
            go_to_element: 'Show this element on the diagram',
        },

        consult_version_dialog: {
            title: 'Browse a previous version',
            description:
                'Pick a version: it opens read-only, without changing the current schema.',
            loading: 'Loading versions…',
            empty: 'This project has no version yet.',
            retry: 'Try again',
            consult: 'Open',
            consulting: 'Opening…',
            close: 'Close',
            automatic_version: 'Automatic version',
            numbered_version: 'Version {{numero}}',
            read_only: 'Read-only',
            close_viewer: 'Close the version',
            viewer_error: 'This version cannot be displayed.',
            errors: {
                unauthorized: 'Your session has expired. Sign in again.',
                forbidden:
                    'Only the project manager can create a named version.',
                unavailable:
                    'This version cannot be found, or the server does not offer this function yet.',
                invalid: 'The server refused this request.',
                server: 'The server had a problem. Try again later.',
                network: 'The server cannot be reached.',
                timeout: 'The server took too long to answer.',
                aborted: 'The request was cancelled.',
                bad_response: 'The server answer is not valid.',
                config: 'The application is not set up to reach the server.',
            },
        },

        script_sql: {
            title: 'Export to SQL',
            description:
                'The server generates the full creation script and keeps it, so that any delivered file can be found again.',
            loading: 'Loading…',
            manager_only:
                'Only the project manager can export the schema to SQL. Ask them for the script.',
            no_access: 'You no longer have access to this project.',
            version: 'Version to export',
            current_state: 'Current state',
            current_state_hint:
                'The state saved on the server is first recorded as an automatic version. Changes made only in this browser (indexes, notes…) are not included.',
            dialect: 'Database',
            generate: 'Generate the script',
            generating: 'Generating…',
            result: 'Generated script',
            ready: 'The script is ready.',
            warnings: 'Warnings',
            losses: 'Deleted, or may be lost',
            preview: 'Script preview',
            download: 'Download the file',
            close: 'Close',
            codes: {
                SCHEMA_VIDE: 'The schema is empty: there is nothing to export.',
                SCHEMA_INCOHERENT:
                    'The schema is inconsistent. Fix these errors before generating the script:',
            },
        },

        version_workflow: {
            statuses: {
                BROUILLON: 'Draft',
                EN_ATTENTE: 'Pending',
                APPROUVEE: 'Approved',
                REFUSEE: 'Rejected',
            },
            submit: 'Submit for approval',
            submit_named: 'Submit "{{name}}" for approval',
            submitted_by: 'Submitted by {{login}} on {{date}}',
            submitted_toast: {
                title: 'Version submitted',
                description: 'The reviewers of the project can now decide.',
            },
            submit_forbidden:
                'Only a designer of the project can submit a version.',
            uncertain:
                'The outcome is uncertain: check the status of the version before trying again.',
            pending_count_one: '{{count}} version to review',
            pending_count_other: '{{count}} versions to review',
            pending_title: 'Versions to review',
            review: 'Review',
            review_named: 'Review "{{name}}"',
            request_toast: {
                title: '{{login}} requests an approval',
                description:
                    'Open the versions to review at the top of the editor.',
            },
            decide: 'Decide',
            decide_named: 'Decide on "{{name}}"',
            decide_title: 'Approve or reject a version',
            decide_description:
                'An approved version can be used to generate a migration script. A decision cannot be changed.',
            decided_by: {
                APPROUVEE: 'Approved by {{login}} on {{date}}',
                REFUSEE: 'Rejected by {{login}} on {{date}}',
            },
            reason_shown: 'Reason:',
            compare_hint:
                'Before deciding, check what changes, and above all what would be deleted.',
            compare_with:
                'Compare with "{{name}}", the previous approved version',
            no_previous:
                'No version was approved before this one: its whole schema is to be reviewed.',
            browse: 'Browse the versions',
            reason: 'Reason',
            reason_hint: 'Required to reject, optional to approve.',
            reason_errors: {
                required: 'Give a reason to reject this version.',
                too_long: 'The reason is too long.',
                invalid_characters: 'The reason contains forbidden characters.',
            },
            approve: 'Approve',
            reject: 'Reject',
            decided_toast: {
                APPROUVEE: 'Version approved',
                REFUSEE: 'Version rejected',
            },
            decision_toast: {
                APPROUVEE: '{{login}} approved a version',
                REFUSEE: '{{login}} rejected a version',
                description: 'The details are in the list of versions.',
            },
            reviewer_only:
                'Only a reviewer of the project can approve or reject a version.',
            not_pending: 'This version is no longer waiting for a decision.',
            no_access: 'You no longer have access to this project.',
            codes: {
                STATUT_INVALIDE:
                    'The status of this version has changed: this action is no longer possible.',
                AUCUN_RELECTEUR:
                    'The project has no reviewer. Ask the manager to give this role to a participant.',
            },
        },

        migration_script: {
            menu_item: 'Migration script…',
            title: 'Generate a migration script',
            description:
                'The script turns a database from one version of the schema into another. DraftDB never runs it.',
            manager_only:
                'Only the project manager can generate a migration script.',
            no_approved:
                'No version is approved yet. Submit a version, then ask a reviewer to approve it: a migration always goes to an approved version.',
            source: 'From version',
            target: 'To version',
            target_hint: 'Only approved versions can be the target.',
            losses_title: 'This migration deletes or may lose:',
            losses_hint:
                'No script has been generated yet. Check this list before you confirm.',
            confirm_losses: 'Confirm the losses and generate',
            codes: {
                VERSION_NON_APPROUVEE:
                    'The target version is not approved: the script cannot be generated.',
                VERSIONS_IDENTIQUES: 'Choose two different versions.',
            },
        },

        compare_versions_dialog: {
            title: 'Compare two versions',
            description:
                'Pick two versions, or one version and the current state. Nothing is changed.',
            loading: 'Loading versions…',
            retry: 'Try again',
            first_version: 'First version',
            second_version: 'Second version',
            choose_version: 'Choose a version',
            current_state: 'Current state',
            current_state_description:
                'The state of the project when the comparison was requested.',
            automatic_version: 'Automatic version',
            numbered_version: 'Version {{numero}}',
            swap: 'Swap the two versions',
            compare: 'Compare',
            comparing: 'Comparing…',
            close: 'Close',
            reordered:
                'The versions were put back in chronological order: the oldest is the base.',
            tab_differences: 'Differences',
            tab_description: 'Description',
            no_difference: 'No difference between these two versions.',
            no_description: 'No description.',
            in_table: 'in table',
            summary: {
                added: 'Added elements',
                removed: 'Removed elements',
                changed: 'Modified elements',
            },
            count: {
                none: 'none',
                tables_one: '{{count}} table',
                tables_other: '{{count}} tables',
                fields_one: '{{count}} column',
                fields_other: '{{count}} columns',
                indexes_one: '{{count}} index',
                indexes_other: '{{count}} indexes',
                relationships_one: '{{count}} relationship',
                relationships_other: '{{count}} relationships',
            },
            object: {
                table: 'Table',
                field: 'Column',
                index: 'Index',
                relationship: 'Relationship',
            },
            kind: { added: 'added', removed: 'removed', changed: 'modified' },
            attributes: {
                name: 'name',
                schema: 'schema',
                comments: 'comments',
                isView: 'view',
                type: 'type',
                primaryKey: 'primary key',
                unique: 'unique',
                nullable: 'nullable',
                default: 'default value',
                characterMaximumLength: 'length',
                precision: 'precision',
                scale: 'scale',
                increment: 'auto-increment',
                collation: 'collation',
                fieldIds: 'columns',
                sourceTableId: 'source table',
                targetTableId: 'target table',
                sourceFieldId: 'source column',
                targetFieldId: 'target column',
                sourceCardinality: 'source cardinality',
                targetCardinality: 'target cardinality',
            },
            errors: {
                same: 'Choose two different versions.',
                compare_failed:
                    'These versions cannot be compared: one of the schemas is not readable.',
                unauthorized: 'Your session has expired. Sign in again.',
                forbidden:
                    'Only the project manager can create a named version.',
                unavailable:
                    'A version cannot be found, or the server does not offer this function yet.',
                invalid: 'The server refused this request.',
                server: 'The server had a problem. Try again later.',
                network: 'The server cannot be reached.',
                timeout: 'The server took too long to answer.',
                aborted: 'The request was cancelled.',
                bad_response: 'The server answer is not valid.',
                config: 'The application is not set up to reach the server.',
            },
        },

        projet_details: {
            button: 'Project details',
            title: 'Project details',
            name: 'Name',
            description: 'Description',
            no_description: 'No description',
            database_type: 'Database',
            created_at: 'Created',
            updated_at: 'Last modified',
            tables: 'Tables',
            relationships: 'Relationships',
            identifier: 'Identifier',
        },
        api_errors: {
            connexion: {
                title: 'Unable to sign in',
                identifiants: 'Incorrect login or password.',
                validation: 'The server rejected the login or the password.',
                network: 'The server is unreachable. Check your connection.',
                unavailable: 'Sign-in is not available on this server.',
                invalid_response:
                    'Unexpected server response. Please try again.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
            mot_de_passe: {
                title: 'Unable to change the password',
                actuel_faux: 'The current password is incorrect',
                validation: 'The server rejected the new password.',
                network:
                    'The server is unreachable. If the request was sent, the password may have been changed.',
                unavailable:
                    'Changing the password is not available on this server.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
            trop_de_requetes: 'Too many attempts. Try again in a few seconds.',
            compte_bloque: {
                jusqu_a:
                    'Too many failures: this account is locked until {{heure}}.',
                sans_heure:
                    'Too many failures: this account is locked for a few minutes.',
            },
            inscription: {
                title: 'Unable to create the account',
                validation: 'The server rejected the login or the password.',
                network:
                    'The server is unreachable. Check your connection. If the request was sent, the account may have been created.',
                unavailable:
                    'Account creation is not available on this server.',
                invalid_response:
                    'Unexpected server response. The account may have been created.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
            table: {
                title: 'Unable to add the table',
                warnings_title: 'Table added with a warning',
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden: 'Only a project designer can modify the schema',
                not_found: 'Project not found',
                validation: 'The table was rejected by the server',
                network: 'The server is unreachable. Check your connection.',
                unknown: 'An unexpected error occurred. Please try again.',
            },
            import: {
                title: 'Unable to import the dump',
                unauthenticated:
                    'Your session has expired. Sign in again. Nothing was saved.',
                forbidden: 'Only the project owner can import a dump.',
                not_found: 'Project not found. Nothing was saved.',
                too_large:
                    'The file is too large for the server. Nothing was saved.',
                main_detenue:
                    'Someone else has control: the schema is read-only. Nothing was saved.',
                validation:
                    'The server rejected the imported schema. Nothing was saved.',
                network:
                    'The server is unreachable. Check your connection. Nothing was saved.',
                unknown:
                    'An unexpected error occurred. Nothing was saved. Please try again.',
            },
            table_delete: {
                title: 'Could not delete the table',
                confirm_title: 'Delete table "{{name}}"?',
                confirm_description:
                    'The table and its columns will be removed from the schema. The following links are affected:',
                foreign_keys: 'Foreign keys',
                indexes: 'Indexes',
                no_links: 'No foreign key or index is linked to this table.',
                confirm_action: 'Delete',
                cancel: 'Cancel',
                unauthenticated: 'You must be signed in to delete a table.',
                forbidden:
                    'Only a designer of the project can change the schema.',
                not_found: 'Table or project not found. Nothing was changed.',
                validation:
                    'The request was refused by the server. Nothing was changed.',
                network: 'The server is unreachable. Nothing was changed.',
                unknown: 'An unexpected error occurred. Nothing was changed.',
            },
            table_update: {
                title: 'Could not modify the table',
                warnings_title: 'Change saved with a warning',
                confirm_title: 'Delete column "{{name}}"?',
                confirm_description:
                    'The column will be removed from table "{{table}}". The following links are affected:',
                confirm_action: 'Delete',
                cancel: 'Cancel',
                unauthenticated:
                    'You must be signed in to modify the schema. Nothing was changed.',
                forbidden:
                    'Only a designer of the project can change the schema. Nothing was changed.',
                not_found:
                    'Table or column not found. It may have been deleted by someone else. Nothing was changed.',
                validation:
                    'The change was refused by the server. Nothing was changed.',
                network: 'The server is unreachable. Nothing was changed.',
                unknown: 'An unexpected error occurred. Nothing was changed.',
            },
            coherence: {
                title: 'Could not check consistency with the server',
                unauthenticated: 'You must be signed in to run the check.',
                forbidden: 'You do not have access to this project.',
                network: 'The server is unreachable.',
                unknown: 'An unexpected error occurred.',
            },
            relation_create: {
                title: 'Could not link the tables',
                warnings_title: 'Relationship added with a warning',
                unauthenticated:
                    'You must be signed in to modify the schema. Nothing was changed.',
                forbidden:
                    'Only a designer of the project can change the schema. Nothing was changed.',
                validation:
                    'The relationship was refused by the server. Nothing was changed.',
                network: 'The server is unreachable. Nothing was changed.',
                unknown: 'An unexpected error occurred. Nothing was changed.',
            },
            relation_update: {
                title: 'Could not modify the relationship',
                warnings_title: 'Relationship modified with a warning',
                unauthenticated:
                    'You must be signed in to modify the schema. Nothing was changed.',
                forbidden:
                    'Only a designer of the project can change the schema. Nothing was changed.',
                not_found:
                    'The relationship no longer exists on the server. It was removed from the editor.',
                validation:
                    'The change was refused by the server. Nothing was changed.',
                network: 'The server is unreachable. Nothing was changed.',
                unavailable:
                    'The server cannot modify relationships yet. Nothing was changed.',
                unknown: 'An unexpected error occurred. Nothing was changed.',
            },
            relation_delete: {
                title: 'Could not delete the relationship',
                unauthenticated:
                    'You must be signed in to modify the schema. Nothing was changed.',
                forbidden:
                    'Only a designer of the project can change the schema. Nothing was changed.',
                network: 'The server is unreachable. Nothing was changed.',
                unavailable:
                    'The server cannot delete relationships yet. Nothing was changed.',
                unknown: 'An unexpected error occurred. Nothing was changed.',
            },
            projet: {
                title: 'Unable to create the project',
                unauthenticated: 'Your session has expired. Sign in again.',
                validation: 'The project was rejected by the server',
                network: 'The server is unreachable. Check your connection.',
                unknown: 'An unexpected error occurred. Please try again.',
                local_storage:
                    'The project was created on the server but could not be saved in this browser. Please try again.',
            },
            projet_open: {
                title_unauthenticated:
                    'Unable to open the project: not signed in',
                title_forbidden: 'Unable to open the project: access denied',
                title_not_found: 'Unable to open the project: not found',
                title_network: 'Server unreachable',
                title_server: 'Server error',
                title_unknown: 'Unable to open the project',
                unauthenticated: 'Your session has expired. Sign in again.',
                forbidden: 'You are not a participant of this project.',
                not_found: 'This project does not exist or has been deleted.',
                network: 'The server is unreachable. Check your connection.',
                server: 'The server could not load the project. Please try again later.',
                unknown: 'An unexpected error occurred. Please try again.',
                offline_local_copy:
                    'Your local copy is open; it may differ from the server version.',
            },
        },
    },
};

export const enMetadata: LanguageMetadata = {
    name: 'English',
    nativeName: 'English',
    code: 'en',
};
