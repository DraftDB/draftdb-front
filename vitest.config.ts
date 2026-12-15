import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    test: {
        globals: true,
        // Les tests Playwright (e2e/) ne passent pas par Vitest.
        exclude: [...configDefaults.exclude, 'e2e/**'],
        environment: 'happy-dom',
        // Depuis Node 25, le localStorage natif de Node masque celui de happy-dom
        // (il vaut undefined sans --localstorage-file) : on le désactive.
        // Depuis Vitest 4, execArgv est une option de premier niveau (poolOptions a disparu).
        execArgv: ['--no-experimental-webstorage'],
        env: {
            VITE_API_URL: '',
            VITE_USER_ID: '',
        },
        setupFiles: './src/test/setup.ts',
        coverage: {
            reporter: ['text', 'json', 'html'],
            // Depuis Vitest 4, sans include, seuls les fichiers chargés par les tests figurent
            // au rapport : on liste src/ pour garder aussi les fichiers jamais testés.
            include: ['src/**/*.{ts,tsx}'],
            // Les fichiers *.test.* sont exclus d'office ; on retire aussi les utilitaires de test.
            exclude: ['src/test/', '**/__tests__/**'],
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
});
