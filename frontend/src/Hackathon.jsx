import { useEffect } from 'react';
import { Api } from './api.js';
import { StatusMark, useApp } from './app.jsx';
import { Scoreboard } from './Board.jsx';
import { Failure, Loading } from './Home.jsx';
import {
  AddMemberModal, AssignJudgeModal, CreateTeamModal, DeleteHackathonModal, EditHackathonModal,
  ProjectFormModal, ProjectModal, RemoveMemberModal, SignInModal,
} from './modals.jsx';
import { ROLE_LABEL, fmtRange, initials, relativeTo, useAsync, useSession } from './util.js';

const TABS = [['teams', 'Teams'], ['leaderboard', 'Leaderboard'], ['judges', 'Judges']];

export default function HackathonPage({ id, tab }) {
  const { user } = useSession();
  const { openModal } = useApp();
  const active = TABS.some(([k]) => k === tab) ? tab : 'teams';

  const { data, error, loading, retry, reload } = useAsync(async () => {
    const [hk, teams, board, judges] = await Promise.all([Api.hackathon(id), Api.teams(id), Api.leaderboard(id), Api.judges(id)]);
    return { hk, teams, board: board.leaderboard, judges };
  }, [id]);

  useEffect(() => { document.title = data ? `${data.hk.title} · HackMate` : 'HackMate'; }, [data?.hk.title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />;
  if (error?.status === 404) {
    return (
      <div className="state">
        <h2>Hackathon not found</h2>
        <p>It may have been deleted.</p>
        <a className="btn btn-primary" href="#/">Back to all hackathons</a>
      </div>
    );
  }
  if (error) return <Failure error={error} retry={retry} />;

  const { hk, teams, board, judges } = data;
  const owner = user?.role === 'ORGANIZER' && user.id === hk.organizerId;
  const ctx = { hk, teams, judges, reload, user, owner, openModal };
  const when = hk.status === 'UPCOMING'
    ? (new Date(hk.startDate) > new Date() ? `Starts ${relativeTo(hk.startDate)}` : 'Registration is open')
    : hk.status === 'ACTIVE' ? 'In progress' : `Ended ${relativeTo(hk.endDate)}`;

  return (
    <>
      <header className="hk-head">
        <a className="back" href="#/">All hackathons</a>
        <div className="hk-title">
          <div>
            <p className="hero-kicker"><StatusMark status={hk.status} /><span>{when}</span></p>
            <h1>{hk.title}</h1>
          </div>
          {owner && (
            <div className="owner-actions">
              <button className="btn btn-ghost" type="button" onClick={() => openModal(<EditHackathonModal hk={hk} reload={reload} />, { wide: true, label: 'Edit hackathon' })}>Edit</button>
              <button className="btn btn-danger-ghost" type="button" onClick={() => openModal(<DeleteHackathonModal hk={hk} />, { label: 'Delete hackathon' })}>Delete</button>
            </div>
          )}
        </div>
        <p className="lede">{hk.description}</p>
        <dl className="facts">
          <Fact k="When" v={fmtRange(hk.startDate, hk.endDate)} />
          <Fact k="Where" v={hk.location} />
          <Fact k="Team size" v={`Up to ${hk.maxTeamSize} people`} />
          <Fact k="Teams" v={String(teams.length)} />
        </dl>
      </header>

      <div className="tabs-bar"><div className="tabs" role="tablist">
        {TABS.map(([key, label]) => (
          <a key={key} role="tab" href={`#/h/${hk.id}/${key}`} aria-selected={key === active} className={key === active ? 'on' : ''}>
            {label}
            {key === 'teams' && <span className="tab-n">{teams.length}</span>}
            {key === 'judges' && <span className="tab-n">{judges.length}</span>}
          </a>
        ))}
      </div></div>

      <section className="panel" role="tabpanel">
        {active === 'teams' && <TeamsPanel {...ctx} />}
        {active === 'leaderboard' && <BoardPanel hk={hk} board={board} />}
        {active === 'judges' && <JudgesPanel {...ctx} />}
      </section>
    </>
  );
}

const Fact = ({ k, v }) => <div><dt>{k}</dt><dd>{v}</dd></div>;

/* ---------- teams ---------- */

function TeamsPanel({ hk, teams, judges, reload, user, owner, openModal }) {
  const myTeam = user ? teams.find((t) => t.members.some((m) => m.userId === user.id)) : null;
  const open = hk.status !== 'COMPLETED';
  const canCreate = user?.role === 'PARTICIPANT' && open;

  return (
    <div>
      <div className="panel-bar">
        <h2>Teams</h2>
        {!user && <p className="note-inline"><button className="link" type="button" onClick={() => openModal(<SignInModal />, { label: 'Sign in' })}>Sign in</button> to create or join a team.</p>}
        {canCreate && myTeam && <p className="note-inline">You are in {myTeam.name}.</p>}
        {canCreate && !myTeam && <button className="btn btn-accent" type="button" onClick={() => openModal(<CreateTeamModal hk={hk} reload={reload} />, { label: 'Create a team' })}>Create a team</button>}
      </div>

      {teams.length === 0 ? (
        <div className="state">
          <h2>No teams yet</h2>
          <p>{canCreate ? 'Be the first: create a team and invite people.' : 'Teams will appear here once participants create them.'}</p>
        </div>
      ) : (
        <ul className="teams">
          {teams.map((t) => <TeamCard key={t.id} team={t} {...{ hk, teams, judges, reload, user, owner, open, openModal }} />)}
        </ul>
      )}
    </div>
  );
}

function TeamCard({ team, hk, teams, judges, reload, user, owner, open, openModal }) {
  const isMember = !!user && team.members.some((m) => m.userId === user.id);
  const canManage = open && (isMember || owner);
  const full = team.members.length >= hk.maxTeamSize;
  const p = team.project;

  return (
    <li className={`team${isMember ? ' mine' : ''}`}>
      <div className="team-head">
        <h3>{team.name}</h3>
        <p className="muted">{team.members.length} of {hk.maxTeamSize} seats taken</p>
      </div>

      <div className="seats" role="img" aria-label={`${team.members.length} of ${hk.maxTeamSize} seats taken`}>
        {Array.from({ length: hk.maxTeamSize }, (_, i) => {
          const m = team.members[i];
          return m
            ? <span key={i} className={`seat${m.userId === user?.id ? ' me' : ''}`} title={m.user.name}>{initials(m.user.name)}</span>
            : <span key={i} className="seat empty" title="Open seat" />;
        })}
      </div>

      <ul className="members">
        {team.members.map((m) => {
          const isSelf = m.userId === user?.id;
          const canRemove = open && (isSelf || owner);
          return (
            <li key={m.userId}>
              <span>{m.user.name}{isSelf && <span className="you"> (you)</span>}</span>
              {canRemove && (
                <button className="link danger" type="button" onClick={() => openModal(<RemoveMemberModal team={team} member={m} isSelf={isSelf} reload={reload} />, { label: 'Remove member' })}>
                  {isSelf ? 'Leave' : 'Remove'}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {canManage && !full && <button className="btn btn-ghost small" type="button" onClick={() => openModal(<AddMemberModal team={team} teams={teams} reload={reload} />, { label: 'Add a member' })}>Add a member</button>}
      {canManage && full && <p className="muted small">Team is full</p>}

      {p ? (
        <div className="project-box">
          <div>
            <p className="project-title">{p.title}</p>
            <p className="project-desc">{p.description}</p>
          </div>
          <div className="project-actions">
            <button className="btn btn-ghost" type="button" onClick={() => openModal(<ProjectModal team={team} hk={hk} judges={judges} reload={reload} />, { wide: true, label: p.title })}>
              {user?.role === 'JUDGE' ? 'Review project' : 'Open project'}
            </button>
            {isMember && open && <button className="btn btn-ghost" type="button" onClick={() => openModal(<ProjectFormModal team={team} reload={reload} />, { wide: true, label: 'Edit project' })}>Edit</button>}
          </div>
        </div>
      ) : (
        <div className="project-box empty">
          <p className="muted">{isMember ? 'No project yet. Submit one before the event ends.' : 'No project submitted yet.'}</p>
          {isMember && open && <button className="btn btn-primary" type="button" onClick={() => openModal(<ProjectFormModal team={team} reload={reload} />, { wide: true, label: 'Submit a project' })}>Submit project</button>}
        </div>
      )}
    </li>
  );
}

/* ---------- leaderboard ---------- */

function BoardPanel({ hk, board }) {
  const reviewed = board.some((e) => e.status === 'REVIEWED');
  return (
    <div>
      <div className="panel-bar">
        <h2>Leaderboard</h2>
        <p className="note-inline">Average judge score, 1 to 10. Teams with equal scores share a rank.</p>
      </div>
      {board.length === 0 ? (
        <div className="state"><h2>Nothing to rank yet</h2><p>Teams appear here as soon as they register for this hackathon.</p></div>
      ) : (
        <>
          <div className="board-wrap">
            <Scoreboard entries={board} onOpen={() => { location.hash = `#/h/${hk.id}/teams`; }} />
          </div>
          {!reviewed && <p className="note-inline pad">No project has been scored yet. Assigned judges score projects from the Teams tab.</p>}
        </>
      )}
    </div>
  );
}

/* ---------- judges ---------- */

function JudgesPanel({ hk, judges, reload, owner, openModal }) {
  return (
    <div>
      <div className="panel-bar">
        <h2>Judges</h2>
        {owner && <button className="btn btn-accent" type="button" onClick={() => openModal(<AssignJudgeModal hk={hk} judges={judges} reload={reload} />, { label: 'Assign a judge' })}>Assign a judge</button>}
      </div>
      {judges.length === 0 ? (
        <div className="state">
          <h2>No judges assigned</h2>
          <p>{owner ? 'Assign judges so projects can be scored.' : 'The organizer has not assigned judges yet.'}</p>
        </div>
      ) : (
        <ul className="judges">
          {judges.map((j) => (
            <li key={j.id}><span className="seat">{initials(j.name)}</span><span>{j.name}</span><span className="muted">{ROLE_LABEL[j.role]}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}
