import React from 'react';
import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import type * as XYFlow from '@xyflow/react';
import { airbnbDb } from '@/templates-data/templates/airbnb-db';
import { TemplatePage } from '../template-page';

const fitView = vi.hoisted(() => vi.fn());
vi.mock('@xyflow/react', async (importOriginal) => {
    const original = await importOriginal<typeof XYFlow>();
    return {
        ...original,
        useReactFlow: () => ({ ...original.useReactFlow(), fitView }),
    };
});

const renderPage = () => {
    const router = createMemoryRouter(
        [
            {
                path: 'templates/:templateSlug',
                element: <TemplatePage />,
                loader: () => ({ template: airbnbDb }),
            },
        ],
        { initialEntries: [`/templates/${airbnbDb.slug}`] }
    );

    return render(
        <HelmetProvider>
            <TooltipProvider>
                <RouterProvider router={router} />
            </TooltipProvider>
        </HelmetProvider>
    );
};

describe('TemplatePage', () => {
    let consoleError: MockInstance<typeof console.error>;

    beforeEach(() => {
        fitView.mockClear();
        consoleError = vi.spyOn(console, 'error');
    });

    afterEach(() => {
        consoleError.mockRestore();
    });

    it('affiche le schéma du modèle en lecture seule, sans erreur console', async () => {
        const { container } = renderPage();

        expect(
            await screen.findByRole('heading', { level: 1 })
        ).toHaveTextContent(airbnbDb.name);
        await waitFor(() => {
            expect(
                container.querySelectorAll('.react-flow__node')
            ).toHaveLength(airbnbDb.diagram.tables?.length ?? 0);
        });

        // « Réorganiser le diagramme » n'existe qu'en édition.
        expect(container.querySelector('.lucide-search')).not.toBeNull();
        expect(container.querySelector('.lucide-layout-grid')).toBeNull();
        expect(consoleError).not.toHaveBeenCalled();
    });

    // Sans CanvasProvider, le cadrage est une fonction vide : rien ne plante,
    // mais le schéma reste affiché à 100 % sur un coin.
    it('cadre le schéma au chargement', async () => {
        renderPage();

        await waitFor(() => expect(fitView).toHaveBeenCalled(), {
            timeout: 3000,
        });
    });
});
