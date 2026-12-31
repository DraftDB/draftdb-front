import { cloneDiagram } from './clone';
import { diagramSchema, type Diagram } from './domain/diagram';
import { generateDiagramId } from './utils';

export const runningIdGenerator = (): (() => string) => {
    let id = 0;
    return () => (id++).toString();
};

export const cloneDiagramWithRunningIds = (
    diagram: Diagram
): { diagram: Diagram; idsMap: Map<string, string> } => {
    const { diagram: clonedDiagram, idsMap } = cloneDiagram(diagram, {
        generateId: runningIdGenerator(),
    });

    return { diagram: clonedDiagram, idsMap };
};

export const diagramToJSONOutput = (diagram: Diagram): string => {
    const clonedDiagram = cloneDiagramWithRunningIds(diagram).diagram;
    return JSON.stringify(clonedDiagram, null, 2);
};

/** `idsMap` : identifiants du JSON -> ceux du diagramme obtenu. */
export const diagramWithIdsMapFromJSONInput = (
    json: string
): { diagram: Diagram; idsMap: Map<string, string> } => {
    const loadedDiagram = JSON.parse(json);

    const diagram = diagramSchema.parse({
        ...loadedDiagram,
        createdAt: new Date(),
        updatedAt: new Date(),
    });

    const { diagram: clone, idsMap } = cloneDiagram(diagram);
    return { diagram: { ...clone, id: generateDiagramId() }, idsMap };
};

export const diagramFromJSONInput = (json: string): Diagram =>
    diagramWithIdsMapFromJSONInput(json).diagram;
