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
        poolOptions: {
            forks: { execArgv: ['--no-experimental-webstorage'] },
        },
        env: {
            VITE_API_URL: '',
            VITE_USER_ID: '',
        },
        setupFiles: './src/test/setup.ts',
        coverage: {
            reporter: ['text', 'json', 'html'],
            exclude: ['node_modules/', 'src/test/setup.ts'],
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
});
