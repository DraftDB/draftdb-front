import React from 'react';
import type { Example } from './examples-data/examples-data';
import { Import } from 'lucide-react';
import { Label } from '@/components/label/label';
import { Button } from '@/components/button/button';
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
import { Spinner } from '@/components/spinner/spinner';

export interface ExampleCardProps {
    example: Example;
    utilizeExample: () => void;
    loading: boolean;
}

export const ExampleCard: React.FC<ExampleCardProps> = ({
    example,
    utilizeExample,
    loading,
}) => {
    const { effectiveTheme } = useTheme();

    return (
        <div
            onClick={utilizeExample}
            className="flex h-96 w-full cursor-pointer flex-col overflow-hidden rounded-2xl bg-card shadow-table ring-1 ring-border transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-flottant hover:ring-marque motion-reduce:hover:translate-y-0"
        >
            <div className="flex h-12 items-center justify-between px-3">
                <div className="flex items-center gap-2">
                    <Tooltip>
                        <TooltipTrigger className="mr-1">
                            <img
                                src={
                                    databaseSecondaryLogoMap[
                                        example.diagram.databaseType
                                    ]
                                }
                                className="h-5 max-w-fit"
                                alt="database"
                            />
                        </TooltipTrigger>
                        <TooltipContent>
                            {
                                databaseTypeToLabelMap[
                                    example.diagram.databaseType
                                ]
                            }
                        </TooltipContent>
                    </Tooltip>
                    <Label className="cursor-pointer text-base font-bold">
                        {example.name}
                    </Label>
                </div>
                <div className="flex flex-row">
                    {loading ? (
                        <Spinner className="size-5" />
                    ) : (
                        <Button
                            variant="ghost"
                            className="size-9 p-0 text-muted-foreground"
                        >
                            <Import className="size-5" />
                        </Button>
                    )}
                </div>
            </div>
            <div className="grow overflow-hidden">
                <img
                    src={
                        effectiveTheme === 'dark'
                            ? example.imageDark
                            : example.image
                    }
                    alt={example.name}
                    className="w-fit object-cover"
                />
            </div>
            <div className="flex p-4 text-base text-muted-foreground">
                {example.description}
            </div>
        </div>
    );
};
