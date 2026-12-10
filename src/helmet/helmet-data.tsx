import React from 'react';
import { Helmet } from 'react-helmet-async';

const TITLE = 'DraftDB - Éditeur de diagrammes de bases de données';
const DESCRIPTION =
    'DraftDB est un éditeur open source de diagrammes de bases de données : concevez votre schéma, importez un dump SQL et exportez vos scripts SQL.';

export const HelmetData: React.FC = () => (
    <Helmet>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <title>{TITLE}</title>
    </Helmet>
);
