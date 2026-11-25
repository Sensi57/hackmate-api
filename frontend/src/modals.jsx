// Modal flows: auth, hackathon forms, teams, members, projects, reviews.
import { useState } from 'react';
import { Api, setSession } from './api.js';
import { useApp } from './app.jsx';
import { ConfirmModal, DialogHead, FormModal } from './Form.jsx';
import {
  ROLE_LABEL, errorText, fmtDay, fromLocalInput, toLocalInput, useAsync, useSession,
} from './util.js';

/* ---------- auth ---------- */

// Accounts created by `python -m app.seed`. Delete this list to hide the shortcuts.
const DEMO_ACCOUNTS = [
  { label: 'Organizer', email: 'organizer@hackmate.dev' },
  { label: 'Participant', email: 'alex@hackmate.dev' },
  { label: 'Judge', email: 'judge1@hackmate.dev' },
];

export function SignInModal() {
  const { toast, openModal } = useApp();
  return (
    <FormModal
      title="Sign in"
      fields={[
        { name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'username' },
        { name: 'password', label: 'Password', type: 'password', required: true, autocomplete: 'current-password' },
      ]}
      submitLabel="Sign in"
      extra={(formRef) => (
        <div className="demo">
          <p className="hint">Demo data is loaded. Fill in a demo account (password: password123):</p>
          <div className="chips">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email} className="chip" type="button"
                onClick={() => {
                  formRef.current.elements.email.value = a.email;
                  formRef.current.elements.password.value = 'password123';
                }}
              >{a.label}</button>
            ))}
          </div>
        </div>
      )}
      footer={<p className="switch">New here? <button className="link" type="button" onClick={() => openModal(<RegisterModal />)}>Create an account</button></p>}
      onSubmit={async (v) => {
        const r = await Api.login(v.email.trim(), v.password);
        setSession(r.accessToken, r.user);
        toast(`Signed in as ${r.user.name}`);
      }}
    />
  );
}

export function RegisterModal() {
  const { toast, openModal } = useApp();
  return (
    <FormModal
      title="Create an account"
      sub="Your role decides what you can do: organizers run events, participants form teams, judges score projects."
      fields={[
        { name: 'name', label: 'Name', required: true, minlength: 2, maxlength: 100, autocomplete: 'name' },
        { name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email' },
        { name: 'password', label: 'Password', type: 'password', required: true, minlength: 8, maxlength: 64, hint: '8–64 characters', autocomplete: 'new-password' },
        { name: 'role', label: 'I am a', type: 'select', value: 'PARTICIPANT', options: Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })) },
      ]}
      submitLabel="Create account"
      footer={<p className="switch">Already registered? <button className="link" type="button" onClick={() => openModal(<SignInModal />)}>Sign in</button></p>}
      onSubmit={async (v) => {
        await Api.register({ name: v.name.trim(), email: v.email.trim(), password: v.password, role: v.role });
        const r = await Api.login(v.email.trim(), v.password);
        setSession(r.accessToken, r.user);
        toast(`Welcome, ${r.user.name}`);
      }}
    />
  );
}

/* ---------- hackathons ---------- */

function hackathonFields(hk) {
  const soon = new Date(Date.now() + 7 * 86400000);
  const soonEnd = new Date(soon.getTime() + 2 * 86400000);
  return [
    { name: 'title', label: 'Title', required: true, minlength: 3, maxlength: 100, value: hk?.title },
    { name: 'description', label: 'Description', type: 'textarea', required: true, minlength: 10, value: hk?.description, hint: 'What will teams build? At least 10 characters.' },
    { name: 'location', label: 'Location', required: true, minlength: 2, maxlength: 200, value: hk?.location, half: true },
    { name: 'maxTeamSize', label: 'Max team size', type: 'number', required: true, min: 2, max: 10, value: hk?.maxTeamSize ?? 4, half: true },
    { name: 'startDate', label: 'Starts', type: 'datetime-local', required: true, value: toLocalInput(hk?.startDate ?? soon), half: true },
    { name: 'endDate', label: 'Ends', type: 'datetime-local', required: true, value: toLocalInput(hk?.endDate ?? soonEnd), half: true },
  ];
}

const hackathonBody = (v) => ({
  title: v.title.trim(), description: v.description.trim(), location: v.location.trim(),
  maxTeamSize: Number(v.maxTeamSize), startDate: fromLocalInput(v.startDate), endDate: fromLocalInput(v.endDate),
});

export function CreateHackathonModal() {
  const { toast } = useApp();
  return (
    <FormModal
      title="New hackathon" fields={hackathonFields(null)} submitLabel="Create hackathon"
      onSubmit={async (v) => {
        const created = await Api.createHackathon(hackathonBody(v));
        toast('Hackathon created');
        location.hash = `#/h/${created.id}`;
      }}
    />
  );
}

export function EditHackathonModal({ hk, reload }) {
  const { toast } = useApp();
  const fields = [...hackathonFields(hk), {
    name: 'status', label: 'Status', type: 'select', value: hk.status,
    options: [
      { value: 'UPCOMING', label: 'Upcoming: registration open' },
      { value: 'ACTIVE', label: 'Live: teams are building' },
      { value: 'COMPLETED', label: 'Finished: no more changes' },
    ],
  }];
  return (
    <FormModal
      title="Edit hackathon" fields={fields} submitLabel="Save changes"
      onSubmit={async (v) => {
        await Api.updateHackathon(hk.id, { ...hackathonBody(v), status: v.status });
        toast('Changes saved');
        await reload();
      }}
    />
  );
}

export function DeleteHackathonModal({ hk }) {
  const { toast } = useApp();
  return (
    <ConfirmModal
      danger title={`Delete “${hk.title}”?`} confirmLabel="Delete hackathon"
      message="This also deletes its teams, projects, reviews and judge assignments. It cannot be undone."
      onConfirm={async () => {
        await Api.deleteHackathon(hk.id);
        toast('Hackathon deleted');
        location.hash = '#/';
      }}
    />
  );
}

function PickerModal({ title, sub, role, exclude, emptyText, label, submitLabel, onPick }) {
  const { closeModal, toast } = useApp();
  const { data, error, loading } = useAsync(() => Api.users(role), [role]);
  if (loading || error) {
    return (
      <div className="dlg-body">
        <DialogHead title={title} />
        <p className="muted" role="status">{loading ? 'Loading…' : errorText(error)}</p>
      </div>
    );
  }
  const free = data.filter((u) => !exclude.has(u.id));
  if (!free.length) {
    return (
      <div className="dlg-body">
        <DialogHead title={title} />
        <p>{emptyText}</p>
        <div className="dlg-actions"><button className="btn btn-primary" type="button" onClick={closeModal}>Close</button></div>
      </div>
    );
  }
  return (
    <FormModal
      title={title} sub={sub} submitLabel={submitLabel}
      fields={[{ name: 'id', label, type: 'select', required: true, options: free.map((u) => ({ value: u.id, label: u.name })) }]}
      onSubmit={async (v) => { await onPick(Number(v.id)); }}
    />
  );
}

export function AssignJudgeModal({ hk, judges, reload }) {
  const { toast } = useApp();
  return (
    <PickerModal
      title="Assign a judge" sub="Assigned judges can score each project once." role="JUDGE" label="Judge"
      exclude={new Set(judges.map((j) => j.id))} submitLabel="Assign judge"
      emptyText="Every judge is already assigned to this hackathon."
      onPick={async (id) => { await Api.assignJudge(hk.id, id); toast('Judge assigned'); await reload(); }}
    />
  );
}

/* ---------- teams ---------- */

export function CreateTeamModal({ hk, reload }) {
  const { toast } = useApp();
  return (
    <FormModal
      title="Create a team" sub={`You become the first member. Teams hold up to ${hk.maxTeamSize} people.`}
      fields={[{ name: 'name', label: 'Team name', required: true, minlength: 2, maxlength: 80 }]}
      submitLabel="Create team"
      onSubmit={async (v) => { await Api.createTeam(hk.id, v.name.trim()); toast('Team created'); await reload(); }}
    />
  );
}

export function AddMemberModal({ team, teams, reload }) {
  const { toast } = useApp();
  const busy = new Set(teams.flatMap((t) => t.members.map((m) => m.userId)));
  return (
    <PickerModal
      title={`Add a member to ${team.name}`} sub="Only participants without a team in this hackathon are listed."
      role="PARTICIPANT" label="Participant" exclude={busy} submitLabel="Add to team"
      emptyText="Every participant already has a team in this hackathon."
      onPick={async (id) => { await Api.addMember(team.id, id); toast('Member added'); await reload(); }}
    />
  );
}

export function RemoveMemberModal({ team, member, isSelf, reload }) {
  const { toast } = useApp();
  return (
    <ConfirmModal
      danger
      title={isSelf ? `Leave ${team.name}?` : `Remove ${member.user.name}?`}
      message={isSelf ? 'You can join or create another team in this hackathon afterwards.' : `${member.user.name} will no longer be part of ${team.name}.`}
      confirmLabel={isSelf ? 'Leave team' : 'Remove member'}
      onConfirm={async () => {
        await Api.removeMember(team.id, member.userId);
        toast(isSelf ? 'You left the team' : 'Member removed');
        await reload();
      }}
    />
  );
}

/* ---------- projects & reviews ---------- */

export function ProjectFormModal({ team, reload }) {
  const { toast } = useApp();
  const p = team.project;
  return (
    <FormModal
      title={p ? 'Edit project' : 'Submit a project'}
      sub={`One project per team. It is shown on ${team.name}’s card and scored by judges.`}
      fields={[
        { name: 'title', label: 'Project title', required: true, minlength: 3, maxlength: 100, value: p?.title },
        { name: 'description', label: 'What does it do?', type: 'textarea', required: true, minlength: 10, value: p?.description },
        { name: 'repositoryUrl', label: 'Repository link', type: 'url', value: p?.repositoryUrl, placeholder: 'https://github.com/…', hint: 'Optional' },
        { name: 'demoUrl', label: 'Demo link', type: 'url', value: p?.demoUrl, placeholder: 'https://…', hint: 'Optional' },
      ]}
      submitLabel={p ? 'Save project' : 'Submit project'}
      onSubmit={async (v) => {
        await Api.saveProject(team.id, {
          title: v.title.trim(), description: v.description.trim(),
          repositoryUrl: v.repositoryUrl.trim() || null, demoUrl: v.demoUrl.trim() || null,
        });
        toast(p ? 'Project saved' : 'Project submitted');
        await reload();
      }}
    />
  );
}

export function ProjectModal({ team, hk, judges, reload }) {
  const { user: me } = useSession();
  const project = team.project;
  const { data, error, loading } = useAsync(() => Api.reviews(project.id), [project.id]);

  if (loading || error) {
    return (
      <div className="dlg-body project">
        <DialogHead title={project.title} sub={`by ${team.name}`} />
        <p className="muted" role="status">{loading ? 'Loading reviews…' : errorText(error)}</p>
      </div>
    );
  }

  const names = new Map(judges.map((j) => [j.id, j.name]));
  const mine = me && data.reviews.find((r) => r.judgeId === me.id);
  const assigned = me && judges.some((j) => j.id === me.id);

  let action = null;
  if (me?.role === 'JUDGE') {
    if (mine) action = <p className="note">You scored this project {mine.score}/10.</p>;
    else if (!assigned) action = <p className="note">You are not assigned to this hackathon, so you cannot score its projects.</p>;
    else if (hk.status === 'UPCOMING') action = <p className="note">Scoring opens when the hackathon starts.</p>;
    else action = <ReviewForm project={project} reload={reload} />;
  }

  return (
    <div className="dlg-body project">
      <DialogHead title={project.title} sub={`by ${team.name}`} />
      <p className="desc">{project.description}</p>
      {(project.repositoryUrl || project.demoUrl) && (
        <div className="links">
          {project.repositoryUrl && <a className="btn btn-ghost" href={project.repositoryUrl} target="_blank" rel="noopener noreferrer">Repository</a>}
          {project.demoUrl && <a className="btn btn-ghost" href={project.demoUrl} target="_blank" rel="noopener noreferrer">Live demo</a>}
        </div>
      )}
      <div className="review-sum">
        <strong>{data.averageScore != null ? data.averageScore.toFixed(2) : '–'}</strong>
        <span>{data.count ? `average of ${data.count} review${data.count === 1 ? '' : 's'}` : 'No reviews yet'}</span>
      </div>
      {data.reviews.length > 0 && (
        <ul className="reviews">
          {data.reviews.map((r) => (
            <li key={r.id}>
              <span className="rv-score">{r.score}</span>
              <div>
                <p className="rv-who">{names.get(r.judgeId) || `Judge #${r.judgeId}`}<span className="muted"> · {fmtDay(r.createdAt)}</span></p>
                {r.comment ? <p>{r.comment}</p> : <p className="muted">No comment</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {action}
    </div>
  );
}

function ReviewForm({ project, reload }) {
  const { toast, closeModal } = useApp();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const form = e.currentTarget;
    if (!form.elements.score.checkValidity()) { setError('Enter a whole score from 1 to 10.'); form.elements.score.focus(); return; }
    setBusy(true);
    try {
      await Api.review(project.id, { score: Number(form.elements.score.value), comment: form.elements.comment.value.trim() || null });
      toast('Score submitted');
      closeModal();
      await reload();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form className="form review-form" onSubmit={submit} noValidate>
      <h3>Your score</h3>
      <p className="hint">You can score a project once, so check it before sending.</p>
      <div className="field half">
        <label htmlFor="rv-score">Score, 1 to 10</label>
        <input id="rv-score" name="score" type="number" min="1" max="10" required inputMode="numeric" />
      </div>
      <div className="field">
        <label htmlFor="rv-comment">Comment</label>
        <textarea id="rv-comment" name="comment" rows="3" maxLength="1000" placeholder="What worked, what would you change?" />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dlg-actions"><button className="btn btn-primary" type="submit" disabled={busy}>Submit score</button></div>
    </form>
  );
}
