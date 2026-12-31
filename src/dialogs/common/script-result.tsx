import React from 'react';
import { useTranslation } from 'react-i18next';
import { Download, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/button/button';
import { CodeSnippet } from '@/components/code-snippet/code-snippet';
import type { GeneratedScript } from '@/lib/api/scripts';
import { downloadTextFile } from '@/lib/download-text-file';
import { AlertList } from './alert-list';
import { LossesBox } from './losses-box';

/** Script généré : pertes, avertissements, aperçu et téléchargement. */
export const ScriptResult: React.FC<{ script: GeneratedScript }> = ({
    script,
}) => {
    const { t } = useTranslation();
    return (
        <section className="grid gap-3" aria-label={t('script_sql.result')}>
            <p role="status" className="sr-only">
                {t('script_sql.ready')}
            </p>
            {script.losses.length > 0 ? (
                <LossesBox
                    data-testid="script-losses"
                    title={t('script_sql.losses')}
                    losses={script.losses}
                />
            ) : null}
            {script.warnings.length > 0 ? (
                <div
                    className="grid gap-2 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3"
                    data-testid="script-warnings"
                >
                    <h3 className="flex items-center gap-2 text-sm font-medium">
                        <TriangleAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        {t('script_sql.warnings')}
                    </h3>
                    <AlertList alerts={script.warnings} />
                </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-all font-mono text-xs">
                    {script.fileName}
                </span>
                <Button
                    type="button"
                    size="sm"
                    data-testid="script-download"
                    // Le bouton « Générer » qui avait le focus a disparu.
                    autoFocus
                    onClick={() =>
                        downloadTextFile(script.fileName, script.content)
                    }
                >
                    <Download className="mr-1 size-4" />
                    {t('script_sql.download')}
                </Button>
            </div>
            <div data-testid="script-preview" className="grid">
                <CodeSnippet
                    className="h-56 w-full"
                    code={script.content}
                    editorProps={{
                        options: {
                            ariaLabel: t('script_sql.preview'),
                            // Tab passe au bouton suivant au lieu de rester dans l'aperçu.
                            tabFocusMode: true,
                            scrollbar: { vertical: 'auto', horizontal: 'auto' },
                        },
                    }}
                />
            </div>
        </section>
    );
};
