import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as RouterModule from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    apiConfigured: false,
    openImportDumpDialog: vi.fn(),
    openImportDatabaseDialog: vi.fn(),
    openImportDiagramDialog: vi.fn(),
    openInviteParticipantDialog: vi.fn(),
    openCreateVersionDialog: vi.fn(),
    diagramId: '',
}));

vi.mock('@/lib/api/http-client', () => ({
    isApiConfigured: () => mocks.apiConfigured,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        clearDiagramData: vi.fn(),
        deleteDiagram: vi.fn(),
        updateDiagramUpdatedAt: vi.fn(),
        databaseType: 'generic',
        diagramId: mocks.diagramId,
    }),
}));
vi.mock('@/hooks/use-dialog', () => ({
    useDialog: () => ({
        openCreateDiagramDialog: vi.fn(),
        openOpenDiagramDialog: vi.fn(),
        openExportSQLDialog: vi.fn(),
        openImportDatabaseDialog: mocks.openImportDatabaseDialog,
        openExportImageDialog: vi.fn(),
        openExportDiagramDialog: vi.fn(),
        openImportDiagramDialog: mocks.openImportDiagramDialog,
        openImportDumpDialog: mocks.openImportDumpDialog,
        openInviteParticipantDialog: mocks.openInviteParticipantDialog,
        openCreateVersionDialog: mocks.openCreateVersionDialog,
    }),
}));
vi.mock('@/hooks/use-export-image', () => ({
    useExportImage: () => ({ exportImage: vi.fn() }),
}));
vi.mock('@/hooks/use-history', () => ({
    useHistory: () => ({
        redo: vi.fn(),
        undo: vi.fn(),
        hasRedo: false,
        hasUndo: false,
    }),
}));
vi.mock('@/hooks/use-layout', () => ({
    useLayout: () => ({
        hideSidePanel: vi.fn(),
        showSidePanel: vi.fn(),
        isSidePanelShowed: true,
    }),
}));
vi.mock('@/hooks/use-theme', () => ({
    useTheme: () => ({ setTheme: vi.fn(), theme: 'light' }),
}));
vi.mock('@/hooks/use-local-config', () => ({
    useLocalConfig: () => ({
        scrollAction: 'pan',
        setScrollAction: vi.fn(),
        showCardinality: true,
        setShowCardinality: vi.fn(),
        showFieldAttributes: true,
        setShowFieldAttributes: vi.fn(),
        showMiniMapOnCanvas: true,
        setShowMiniMapOnCanvas: vi.fn(),
        showDBViews: false,
        setShowDBViews: vi.fn(),
    }),
}));
vi.mock('@/context/alert-context/alert-context', () => ({
    useAlert: () => ({ showAlert: vi.fn() }),
}));
vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<typeof RouterModule>()),
    useNavigate: () => vi.fn(),
}));
// i18next n'est pas initialisé dans les tests : `t` renvoie la clé.
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { Menu } from '../menu';

const user = userEvent.setup({ pointerEventsCheck: 0 });

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const ENTREE = 'invite_participant_dialog.menu_item';

const ouvrirActions = async () => {
    render(<Menu />);
    await user.click(screen.getByText('menu.actions.actions'));
    await screen.findByText('menu.actions.new');
};

describe('Menu > Inviter un participant', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.apiConfigured = true;
        mocks.diagramId = PROJET;
    });

    it.each([
        ['en mode local', false, PROJET],
        ['pour un diagramme sans UUID', true, 'abc123'],
    ])('entrée absente %s', async (_cas, apiConfigured, diagramId) => {
        mocks.apiConfigured = apiConfigured;
        mocks.diagramId = diagramId;

        await ouvrirActions();

        expect(screen.queryByText(ENTREE)).toBeNull();
    });

    it('projet du serveur : l’entrée ouvre la boîte d’invitation', async () => {
        await ouvrirActions();

        await user.click(screen.getByText(ENTREE));

        expect(mocks.openInviteParticipantDialog).toHaveBeenCalledTimes(1);
        expect(mocks.openCreateVersionDialog).not.toHaveBeenCalled();
    });
});
