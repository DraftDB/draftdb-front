import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/button/button';

export interface SubmitButtonProps {
    isSubmitting: boolean;
    label: string;
    submittingLabel: string;
}

export const SubmitButton: React.FC<SubmitButtonProps> = ({
    isSubmitting,
    label,
    submittingLabel,
}) => (
    <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? (
            <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {submittingLabel}
            </>
        ) : (
            label
        )}
    </Button>
);
