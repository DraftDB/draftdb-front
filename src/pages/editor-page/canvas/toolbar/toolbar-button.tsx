import React from 'react';
import type { ButtonProps } from '@/components/button/button';
import { Button } from '@/components/button/button';
import { cn } from '@/lib/utils';

export const ToolbarButton = React.forwardRef<
    React.ElementRef<typeof Button>,
    ButtonProps
>((props, ref) => {
    const { className, ...rest } = props;
    return (
        <Button
            ref={ref}
            variant="ghost"
            className={cn('w-8 rounded-xl p-2 sm:w-9', className)}
            {...rest}
        />
    );
});

ToolbarButton.displayName = Button.displayName;
