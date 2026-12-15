// Point d'entrée Vitest de jest-dom : il enregistre les matchers (expect.extend) et
// ajoute leurs types à l'Assertion de Vitest (Vitest 5 ne lit plus jest.Matchers).
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
    cleanup();
});
