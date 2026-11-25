import { useState } from 'react';
import { Api } from './api.js';
import { StatusMark, useApp } from './app.jsx';
import { EmptyBoard, Scoreboard } from './Board.jsx';
import { CreateHackathonModal } from './modals.jsx';
import { errorText, fmtRange, useAsync, useDebounced, useSession } from './util.js';

const TABS = [['', 'All'], ['ACTIVE', 'Live'], ['UPCOMING', 'Upcoming'], ['COMPLETED', 'Finished']];
const LIMIT = 8;

export function Failure({ error, retry }) {
  return (
    <div className="state">
      <h2>Could not load this page</h2>
      <p>{errorText(error)}</p>
      <button className="btn btn-primary" type="button" onClick={retry}>Try again</button>
    </div>
  );
}
export const Loading = () => <p className="loading" role="status">Loading…</p>;

/* The hero shows the first live (or finished) hackathon that already has scores. */
function Hero() {
  const { data } = useAsync(async () => {
    const [live, done] = await Promise.all([
      Api.hackathons({ status: 'ACTIVE', limit: 20 }),
      Api.hackathons({ status: 'COMPLETED', limit: 20 }),
    ]);
    for (const hk of [...live.items, ...done.items].slice(0, 5)) {
      const lb = await Api.leaderboard(hk.id);
      if (lb.leaderboard.some((e) => e.status === 'REVIEWED')) return { hk, board: lb.leaderboard };
    }
    return null;
  }, []);

  if (!data) {
    return (
      <section className="hero">
        <div className="hero-text">
          <h1>Hackathons, teams and scores</h1>
          <p className="lede">Pick an event, build a team, ship a project and watch the board.</p>
        </div>
        <EmptyBoard rows={3} />
      </section>
    );
  }
  const { hk, board } = data;
  return (
    <section className="hero">
      <div className="hero-text">
        <p className="hero-kicker"><StatusMark status={hk.status} /><span>{hk.status === 'ACTIVE' ? 'Current standings' : 'Final results'}</span></p>
        <h1>{hk.title}</h1>
        <p className="lede">{hk.description}</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href={`#/h/${hk.id}/leaderboard`}>Open full leaderboard</a>
          <a className="btn btn-ghost light" href={`#/h/${hk.id}`}>Event details</a>
        </div>
      </div>
      <div className="hero-board">
        <Scoreboard entries={board} limit={4} onOpen={() => { location.hash = `#/h/${hk.id}/leaderboard`; }} />
      </div>
    </section>
  );
}

export default function Home() {
  const { user } = useSession();
  const { openModal } = useApp();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());

  const { data, error, loading, retry } = useAsync(
    () => Api.hackathons({ status, search: q, page, limit: LIMIT }),
    [status, q, page],
  );

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const filtered = !!(status || q);

  return (
    <>
      <Hero />
      <section className="list-wrap" aria-label="Hackathons">
        <div className="list-bar">
          <h2>Events</h2>
          <div className="seg" role="group" aria-label="Filter by status">
            {TABS.map(([value, label]) => (
              <button
                key={value} type="button" className={status === value ? 'on' : ''} aria-pressed={status === value}
                onClick={() => { setStatus(value); setPage(1); }}
              >{label}</button>
            ))}
          </div>
          <input
            type="search" placeholder="Search by title" aria-label="Search hackathons" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          {user?.role === 'ORGANIZER' && (
            <button className="btn btn-accent" type="button" onClick={() => openModal(<CreateHackathonModal />, { wide: true, label: 'New hackathon' })}>New hackathon</button>
          )}
        </div>

        <div className="results" aria-live="polite">
          {loading && <Loading />}
          {error && <Failure error={error} retry={retry} />}
          {data && !loading && (data.items.length === 0 ? (
            <div className="state">
              <h2>{filtered ? 'No hackathons match' : 'No hackathons yet'}</h2>
              <p>{filtered ? 'Clear the search or choose another status.' : user?.role === 'ORGANIZER' ? 'Create the first one to open registration.' : 'Organizers publish events here. Check back soon.'}</p>
              {filtered && <button className="btn btn-ghost" type="button" onClick={() => { setStatus(''); setSearch(''); setPage(1); }}>Clear filters</button>}
            </div>
          ) : (
            <>
              <ul className="rows">
                {data.items.map((hk) => (
                  <li key={hk.id} className={`row ${hk.status.toLowerCase()}`}>
                    <a className="row-link" href={`#/h/${hk.id}`}>
                      <span className="stub" aria-hidden="true">
                        <b>{new Date(hk.startDate).getDate()}</b>
                        <span>{new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(hk.startDate))}</span>
                      </span>
                      <span className="row-main">
                        <span className="row-title">{hk.title}</span>
                        <span className="row-desc">{hk.description}</span>
                      </span>
                      <span className="row-meta"><StatusMark status={hk.status} /><span>{fmtRange(hk.startDate, hk.endDate)}</span></span>
                      <span className="row-meta"><span>{hk.location}</span><span className="muted">Teams of up to {hk.maxTeamSize}</span></span>
                    </a>
                  </li>
                ))}
              </ul>
              {pages > 1 ? (
                <nav className="pager" aria-label="Pages">
                  <button className="btn btn-ghost" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                  <span>Page {data.page} of {pages}</span>
                  <button className="btn btn-ghost" type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
                </nav>
              ) : <p className="count-note">{data.total} hackathon{data.total === 1 ? '' : 's'}</p>}
            </>
          ))}
        </div>
      </section>
    </>
  );
}
