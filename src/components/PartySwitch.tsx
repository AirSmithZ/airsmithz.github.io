import type { PartySize } from '../types';

const PARTIES: { size: PartySize; label: string }[] = [
  { size: 4, label: '四人' },
  { size: 2, label: '两人' },
];

export function PartySwitch({
  party,
  disabled = false,
  onChoose,
}: {
  party: PartySize;
  disabled?: boolean;
  onChoose: (party: PartySize) => void;
}) {
  return (
    <div
      className="party"
      role="radiogroup"
      aria-label="同行人数"
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onChoose(party === 4 ? 2 : 4);
      }}
    >
      {PARTIES.map((item) => (
        <button
          key={item.size}
          type="button"
          role="radio"
          aria-checked={party === item.size}
          disabled={disabled}
          className={party === item.size ? 'is-on' : ''}
          data-testid={`party-${item.size}`}
          onClick={() => onChoose(item.size)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
