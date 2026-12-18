import { useState, type FormEvent } from 'react';
import { actions, useTrip } from '../store';
import { editionId, tripChoices, type TripChoice } from '../tripCatalog';

const CHOICES = tripChoices();

function initialChoice(trip: TripChoice['trip'], party: TripChoice['party']): TripChoice['id'] {
  const id = editionId(trip, party);
  return CHOICES.some((item) => item.id === id) ? id : CHOICES[0].id;
}

export function LoginScreen() {
  const { ui } = useTrip();
  const [choiceId, setChoiceId] = useState<TripChoice['id']>(() => initialChoice(ui.trip, ui.party));
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (account.trim() !== 'admin' || password !== '0825') {
      setError('账号或密码不对。再试一次。');
      return;
    }
    const choice = CHOICES.find((item) => item.id === choiceId) ?? CHOICES[0];
    setError('');
    actions.signIn(choice.trip, choice.party);
  }

  return (
    <main className="gate">
      <form className="gate__sheet" onSubmit={onSubmit}>
        <header className="gate__brand">
          <span className="gate__mark" aria-hidden>
            ✦
          </span>
          <div>
            <p className="eyebrow">出行</p>
            <h1>选一趟</h1>
            <p className="gate__lede">进去之后，名称、概览、地图、开销和行程都按这一趟来。</p>
          </div>
        </header>

        <div
          className="gate__trips"
          role="radiogroup"
          aria-label="这一趟"
          onKeyDown={(event) => {
            const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
            if (!delta) return;
            event.preventDefault();
            const index = CHOICES.findIndex((item) => item.id === choiceId);
            const next = CHOICES[(index + delta + CHOICES.length) % CHOICES.length];
            setChoiceId(next.id);
            event.currentTarget.querySelector<HTMLButtonElement>(`[data-choice="${next.id}"]`)?.focus();
          }}
        >
          {CHOICES.map((choice) => {
            const on = choiceId === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={on}
                data-choice={choice.id}
                tabIndex={on ? 0 : -1}
                className={`gate__trip${on ? ' is-on' : ''}`}
                onClick={() => setChoiceId(choice.id)}
              >
                <strong>{choice.name}</strong>
                <b>{choice.meta}</b>
                <span>{choice.line}</span>
              </button>
            );
          })}
        </div>

        <label className="field">
          <span>账号</span>
          <input
            name="account"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={account}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setAccount(event.target.value);
              if (error) setError('');
            }}
          />
        </label>
        <label className="field">
          <span>密码</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError('');
            }}
          />
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary gate__go" type="submit">
          进入行程
        </button>
      </form>
    </main>
  );
}
