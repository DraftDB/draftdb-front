import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
    testDir: './e2e',
    outputDir: './test-results',
    // Les tests « full stack » partagent la même base de données.
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI
        ? [
              ['list'],
              ['html', { open: 'never' }],
              ['junit', { outputFile: 'test-results/junit.xml' }],
          ]
        : 'list',
    use: {
        baseURL: BASE_URL,
        // i18next détecte la langue du navigateur : les textes attendus sont en français.
        locale: 'fr-FR',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
    },
    // Tests exécutés sur Firefox. Pour ajouter un navigateur, déclarer un projet de plus,
    // par exemple { name: 'chromium', use: { ...devices['Desktop Chrome'] } }.
    projects: [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }],
    // Lance le front en mode API (VITE_API_URL renseigné). Le back (port 8000) n'est
    // nécessaire que pour les tests full stack (E2E_BACK=1).
    webServer: {
        command: `npm run dev -- --port ${PORT} --strictPort`,
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
            VITE_API_URL: '/',
            VITE_USER_ID: '00000000-0000-0000-0000-000000000001',
        },
    },
});
