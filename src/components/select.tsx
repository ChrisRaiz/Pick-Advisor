import { Select as BaseSelect } from '@base-ui/react/select';

interface Props {
  label: string;
  value: string;
  options: { value: string, label: string }[];
  onChange: (value: string) => void;
}

const kArrow = <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;

export const Select = ({ label, value, options, onChange }: Props) => (
  <BaseSelect.Root value={value} onValueChange={next => next !== null && onChange(next)} items={options}>
    <BaseSelect.Trigger
      aria-label={label}
      className="flex h-10 min-w-44 cursor-pointer items-center justify-between gap-3 rounded-lg border bg-panel px-3 text-sm text-text transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-text"
    >
      <BaseSelect.Value />
      <BaseSelect.Icon className="text-muted">{kArrow}</BaseSelect.Icon>
    </BaseSelect.Trigger>
    {/* Inside the page, so that its styles apply */}
    <BaseSelect.Portal container={document.querySelector<HTMLElement>('.app')}>
      <BaseSelect.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
        <BaseSelect.Popup className="max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-lg border bg-raised p-1 text-sm text-text shadow-lg transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 focus:outline-none">
          <BaseSelect.List>
            {options.map(option => (
              <BaseSelect.Item
                key={option.value} value={option.value}
                className="cursor-pointer rounded-md px-3 py-2 outline-none data-highlighted:bg-line data-selected:font-bold data-selected:text-accent"
              >
                <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
              </BaseSelect.Item>
            ))}
          </BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  </BaseSelect.Root>
);
