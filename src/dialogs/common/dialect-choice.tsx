import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { SCRIPT_DIALECTS } from '@/lib/api/scripts';
import type { ScriptDialect } from '@/lib/api/scripts';

export interface DialectChoiceProps {
    value: ScriptDialect | null;
    onChange: (dialect: ScriptDialect) => void;
}

export const DialectChoice: React.FC<DialectChoiceProps> = ({
    value,
    onChange,
}) => {
    const { t } = useTranslation();
    const name = useId();
    return (
        <fieldset className="grid gap-2" data-testid="dialect-choice">
            <legend className="mb-2 text-sm font-medium leading-none">
                {t('script_sql.dialect')}
            </legend>
            <div className="flex flex-wrap gap-2">
                {SCRIPT_DIALECTS.map((dialect) => (
                    <label
                        key={dialect}
                        className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm focus-within:ring-2 focus-within:ring-ring has-[:checked]:border-marque"
                    >
                        <input
                            type="radio"
                            name={name}
                            value={dialect}
                            checked={value === dialect}
                            onChange={() => onChange(dialect)}
                            className="accent-marque outline-none"
                        />
                        {databaseTypeToLabelMap[dialect]}
                    </label>
                ))}
            </div>
        </fieldset>
    );
};
