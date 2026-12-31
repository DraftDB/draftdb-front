/** Télécharge un texte, sans rien changer à son contenu ni à son nom. */
export const downloadTextFile = (fileName: string, content: string): void => {
    const url = URL.createObjectURL(
        new Blob([content], { type: 'application/sql;charset=utf-8' })
    );
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.click();
    // Laisse au navigateur le temps de commencer la lecture.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
