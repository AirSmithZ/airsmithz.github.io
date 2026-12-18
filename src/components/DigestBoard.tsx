import { digestFromDays } from '../digest';
import { digestForParty } from '../pairNz';
import type { DayPlan, PartySize, TripId } from '../types';

export function DigestBoard({ party, trip, days }: { party: PartySize; trip: TripId; days: DayPlan[] }) {
  const fromDays = trip === 'jan';
  const stops = fromDays ? digestFromDays(days) : digestForParty(party);
  const segments = stops.filter((stop) => stop.region !== '成都').length;
  return (
    <section className="digest digest--stage" aria-label="概览" data-testid="digest-board">
      <div className="digest__sheet">
        <header className="digest__head">
          <p className="digest__kicker">
            <span>{fromDays ? `${days.length} 天` : party === 2 ? '24 天' : '21 天'}</span>
            <span aria-hidden="true">·</span>
            <span>{fromDays ? `${stops.length} 段` : party === 2 ? `${segments} 段` : '9 段'}</span>
          </p>
          <div className="digest__mast">
            <h2>概览</h2>
            <p className="digest__lede">
              {fromDays ? (
                <span>按当天主要停留的地方分段。</span>
              ) : party === 2 ? (
                <span>3 月 3 日从皇后镇离开。机票已按新日期查过，还没出票。</span>
              ) : (
                <span>3 月 1 日 05:00 落到天府。</span>
              )}
              {fromDays ? null : <span>按当晚住下的地方分段。</span>}
            </p>
          </div>
        </header>
        <ol className="digest__stops">
          {stops.map((stop, index) => (
            <li key={stop.region} className={stop.region === '成都' ? 'is-quiet' : undefined} style={{ animationDelay: `${index * 40}ms` }}>
              <span className="digest__index" aria-hidden>
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="digest__body">
                <div className="digest__title">
                  <strong>{stop.region}</strong>
                  <span>{stop.country}</span>
                </div>
                <p className="digest__when">{stop.when}</p>
                <ul>
                  {stop.items.map((item) => (
                    <li key={item.text}>
                      <span className="digest__icon" aria-hidden>
                        {item.icon}
                      </span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
