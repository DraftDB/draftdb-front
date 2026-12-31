import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    env: { API_URL: '/' },
    diagramId: '',
    openExportScriptDialog: vi.fn(),
    openExportSQLDialog: vi.fn(),
    openMigrationScriptDialog: vi.fn(),
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        diagramId: mocks.diagramId,
        databaseType: 'postgresql',
    }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => mocks }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { Menu } from '../menu';

const PROJET = '00000000-0000-4000-8000-0000000000a1';
const ouvrirActions = async () => {
    render(
        <MemoryRouter>
            <Menu />
        </MemoryRouter>
    );
    await userEvent.click(
        screen.getByRole('menuitem', { name: 'menu.actions.actions' })
    );
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.env.API_URL = '/';
    mocks.diagramId = PROJET;
});

describe('Menu Actions : export SQL (CU 3.7)', () => {
    it("projet du serveur : l'export passe par le serveur", async () => {
        await ouvrirActions();
        await userEvent.click(screen.getByTestId('export-script-menu-item'));
        expect(mocks.openExportScriptDialog).toHaveBeenCalledOnce();
        expect(mocks.openExportSQLDialog).not.toHaveBeenCalled();
    });

    it('projet du serveur : script de migration (CU 3.6)', async () => {
        await ouvrirActions();
        await userEvent.click(screen.getByTestId('migration-script-menu-item'));
        expect(mocks.openMigrationScriptDialog).toHaveBeenCalledOnce();
    });

    it.each([
        ['mode local', '', PROJET],
        ['diagramme local', '/', 'abc'],
    ])("%s : l'export de ChartDB est inchangé", async (_cas, url, id) => {
        mocks.env.API_URL = url;
        mocks.diagramId = id;
        await ouvrirActions();
        expect(screen.queryByTestId('export-script-menu-item')).toBeNull();
        expect(screen.queryByTestId('migration-script-menu-item')).toBeNull();
        expect(
            screen.getByRole('menuitem', { name: 'menu.actions.export_sql' })
        ).toHaveAttribute('aria-haspopup', 'menu');
    });
});
