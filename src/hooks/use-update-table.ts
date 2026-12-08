import { useCallback, useState, useEffect, useRef } from 'react';
import { useChartDB } from './use-chartdb';
import { useDebounce } from './use-debounce-v2';
import type { DBTable } from '@/lib/domain';

// Hook for updating table properties with debouncing for performance
export const useUpdateTable = (table: DBTable) => {
    const { updateTable: chartDBUpdateTable } = useChartDB();
    const [localTableName, setLocalTableName] = useState(table.name);

    // En mode API, le serveur peut refuser le nouveau nom : la saisie est alors
    // remise sur le nom réellement enregistré.
    const latestNameRef = useRef(table.name);
    const typedNameRef = useRef(table.name);
    useEffect(() => {
        latestNameRef.current = table.name;
    }, [table.name]);

    // Debounced update function
    const debouncedUpdate = useDebounce(
        useCallback(
            async (value: string) => {
                if (value.trim() && value.trim() !== table.name) {
                    await chartDBUpdateTable(table.id, { name: value.trim() });
                    // Laisse React appliquer l'état accepté avant de relire le nom.
                    await new Promise((resolve) => setTimeout(resolve, 0));
                    if (
                        typedNameRef.current === value &&
                        latestNameRef.current !== value.trim()
                    ) {
                        typedNameRef.current = latestNameRef.current;
                        setLocalTableName(latestNameRef.current);
                    }
                }
            },
            [chartDBUpdateTable, table.id, table.name]
        ),
        1000 // 1000ms debounce
    );

    // Update local state immediately for responsive UI
    const handleTableNameChange = useCallback(
        (value: string) => {
            setLocalTableName(value);
            typedNameRef.current = value;
            debouncedUpdate(value);
        },
        [debouncedUpdate]
    );

    // Update local state when table name changes externally
    useEffect(() => {
        setLocalTableName(table.name);
    }, [table.name]);

    return {
        tableName: localTableName,
        handleTableNameChange,
    };
};
