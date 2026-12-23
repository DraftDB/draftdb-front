import { afterEach, describe, expect, it, vi } from 'vitest';
import { policePourExport } from '../police-export';

describe('policePourExport', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('embarque la police dans l’image, sans adresse extérieure', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(new Blob(['police'])))
        );
        const css = await policePourExport();
        expect(css).toContain("font-family:'Hanken Grotesk Variable'");
        expect(css?.match(/url\(data:/g)).toHaveLength(2);
    });

    it('laisse l’export se faire si la police est introuvable', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(null, { status: 404 }))
        );
        expect(await policePourExport()).toBeUndefined();
    });
});
