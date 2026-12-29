import React from 'react';
import {
    databaseSecondaryLogoMap,
    databaseTypeToLabelMap,
} from '@/lib/databases';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useTheme } from '@/hooks/use-theme';
import type { Template } from '../../../templates-data/templates-data';

export interface TemplateCardProps {
    template: Template;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({ template }) => {
    const { effectiveTheme } = useTheme();
    return (
        <a
            href={`/templates/${template.slug}`}
            className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
            <div className="flex h-80 w-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-card shadow-table ring-1 ring-border transition duration-200 ease-out group-hover:-translate-y-0.5 group-hover:shadow-flottant group-hover:ring-marque motion-reduce:group-hover:translate-y-0">
                <div className="overflow-hidden bg-white p-1 dark:bg-slate-950">
                    <img
                        src={
                            effectiveTheme === 'dark'
                                ? template.imageDark
                                : template.image
                        }
                        alt={template.name}
                        className="size-full rounded object-fill"
                    />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 px-4">
                    <div className="flex items-center gap-1">
                        <h3 className="cursor-pointer text-lg font-semibold">
                            {template.name}
                        </h3>
                    </div>
                    <div className="flex h-full flex-col justify-start pt-1">
                        <Tooltip>
                            <TooltipTrigger className="mr-1">
                                <img
                                    src={
                                        databaseSecondaryLogoMap[
                                            template.diagram.databaseType
                                        ]
                                    }
                                    className="h-5 max-w-fit"
                                    alt="database"
                                />
                            </TooltipTrigger>
                            <TooltipContent>
                                {
                                    databaseTypeToLabelMap[
                                        template.diagram.databaseType
                                    ]
                                }
                            </TooltipContent>
                        </Tooltip>
                    </div>
                </div>
                <div className="flex px-4 py-1 text-left text-sm text-muted-foreground">
                    {template.shortDescription}
                </div>
                <p className="px-4 py-1 text-left text-sm font-medium text-marque">
                    {template.tags.join(', ')}
                </p>
            </div>
        </a>
    );
};
