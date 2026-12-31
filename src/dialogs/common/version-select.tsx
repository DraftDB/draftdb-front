import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/label/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/select/select';
import { useVersionText } from '@/hooks/use-version-text';
import type { VersionSummary } from '@/lib/api/version-history';

export interface VersionSelectProps {
    label: string;
    versions: VersionSummary[];
    value: string;
    onChange: (value: string) => void;
    /** Choix en plus des versions, en tête (« État actuel »). */
    extraOption?: { value: string; label: string };
    testId: string;
}

export const VersionSelect: React.FC<VersionSelectProps> = ({
    label,
    versions,
    value,
    onChange,
    extraOption,
    testId,
}) => {
    const { t } = useTranslation();
    const versionText = useVersionText();
    const id = useId();
    return (
        <div className="grid min-w-0 gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger id={id} aria-label={label} data-testid={testId}>
                    <SelectValue
                        placeholder={t(
                            'compare_versions_dialog.choose_version'
                        )}
                    />
                </SelectTrigger>
                <SelectContent className="max-w-[min(32rem,90vw)]">
                    {extraOption ? (
                        <SelectItem value={extraOption.value}>
                            {extraOption.label}
                        </SelectItem>
                    ) : null}
                    {versions.map((version) => (
                        <SelectItem key={version.id} value={version.id}>
                            {/* Nom venu du serveur : du texte, jamais du HTML. */}
                            {versionText(version)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
};
