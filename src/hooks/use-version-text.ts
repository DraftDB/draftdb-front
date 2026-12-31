import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { VersionSummary } from '@/lib/api/version-history';
import { describeVersion, formatVersionDate } from '@/lib/domain/version-label';

/** Libellé d'une version : son nom, ou la date d'une version automatique. */
export function useVersionText(): (version: VersionSummary) => string {
    const { t, i18n } = useTranslation();
    return useCallback(
        (version) => {
            const label = describeVersion(version);
            switch (label.kind) {
                case 'named':
                    return label.name;
                case 'numbered':
                    return t('consult_version_dialog.numbered_version', {
                        numero: label.numero,
                    });
                case 'automatic':
                    return label.date
                        ? `${t('consult_version_dialog.automatic_version')} · ${formatVersionDate(label.date, i18n.language)}`
                        : t('consult_version_dialog.automatic_version');
            }
        },
        [i18n.language, t]
    );
}
