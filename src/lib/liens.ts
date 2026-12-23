/** Adresses publiques de DraftDB, et du projet dont il est dérivé. */
export const SITE_URL = 'https://draftdb-vitrine.vercel.app/';
export const DOCS_URL = 'https://draftdb-vitrine.vercel.app/docs/';
export const GITHUB_URL = 'https://github.com/DraftDB';
export const CHARTDB_URL = 'https://github.com/chartdb/chartdb';

export const ouvrirLien = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
};
