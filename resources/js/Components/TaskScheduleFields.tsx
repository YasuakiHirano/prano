import InputError from '@/Components/InputError';
import { useId } from 'react';

const dateFields = [
    { name: 'start_date', label: '開始日（任意）' },
    { name: 'due_at', label: '期限（任意）' },
] as const;

type DateField = (typeof dateFields)[number]['name'];

export default function TaskScheduleFields({
    dates,
    errors,
    onChange,
}: {
    dates: Record<DateField, string>;
    errors: Partial<Record<DateField, string>>;
    onChange: (field: DateField, value: string) => void;
}) {
    const id = useId();

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            {dateFields.map(({ name, label }) => {
                const inputId = `${id}-${name}`;

                return (
                    <div key={name} className="min-w-0">
                        <label htmlFor={inputId} className="text-sm font-medium text-slate-700">{label}</label>
                        <input
                            id={inputId}
                            name={name}
                            type="date"
                            value={dates[name]}
                            min={name === 'due_at' ? dates.start_date || undefined : undefined}
                            onChange={(event) => onChange(name, event.target.value)}
                            aria-invalid={Boolean(errors[name])}
                            aria-describedby={errors[name] ? `${inputId}-error` : undefined}
                            className="mt-2 w-full rounded-xl border-slate-200 px-4 py-3 text-sm shadow-sm focus:border-emerald-500 focus:ring-emerald-500"
                        />
                        <InputError id={`${inputId}-error`} message={errors[name]} className="mt-2" />
                    </div>
                );
            })}
        </div>
    );
}
