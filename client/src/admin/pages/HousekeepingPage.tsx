import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ClipboardPlus, Play, RotateCcw, Trash2 } from 'lucide-react';
import { taskInput, taskPriorities, taskTypes, type HousekeepingTask, type TaskStatus } from '@hotel/shared';
import { Field, Modal } from '../../components/ui';
import { labelOf, validate, type FieldErrors } from '../../lib/forms';
import { housekeeping, rooms as roomsApi } from '../../lib/services/hms';
import { EmptyState, PageHeader, Tile, useAction, useConfirm } from '../kit';
import { useAuth } from '../auth';

const COLUMNS: { status: TaskStatus; title: string }[] = [
  { status: 'pending', title: 'To do' },
  { status: 'in_progress', title: 'In progress' },
  { status: 'done', title: 'Done' },
];

export function HousekeepingPage() {
  const [assignee, setAssignee] = useState('');
  const [creating, setCreating] = useState(false);
  const tasks = useQuery({ queryKey: ['admin', 'tasks', assignee], queryFn: () => housekeeping.list({ assigneeId: assignee || undefined }) });
  const team = useQuery({ queryKey: ['admin', 'housekeepers'], queryFn: housekeeping.staff });
  const all = tasks.data ?? [];
  const by = (s: TaskStatus) => all.filter((t) => t.status === s);
  const dirty = all.filter((t) => t.room.status === 'CLEANING' && t.status !== 'done').length;

  return (
    <>
      <PageHeader
        title="Housekeeping"
        subtitle="Today's cleaning, turndown, inspection and maintenance tasks"
        actions={
          <button className="btn btn--primary" onClick={() => setCreating(true)}>
            <ClipboardPlus size={18} /> New task
          </button>
        }
      />
      <div className="tiles">
        <Tile label="To do" value={by('pending').length} />
        <Tile label="In progress" value={by('in_progress').length} />
        <Tile label="Done today" value={by('done').length} />
        <Tile label="Rooms waiting to be cleaned" value={dirty} hint="Rooms return to Available when their cleaning task is done" />
      </div>

      <div className="toolbar toolbar--bare">
        <label className="inline-field">
          <span>Assigned to</span>
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Everyone</option>
            <option value="none">Unassigned</option>
            {team.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tasks.isLoading ? (
        <div className="board">
          {COLUMNS.map((c) => (
            <div key={c.status} className="skeleton" style={{ height: 380 }} />
          ))}
        </div>
      ) : (
        <div className="board">
          {COLUMNS.map((col) => (
            <section key={col.status} className={`board__col board__col--${col.status}`} aria-label={col.title}>
              <header>
                <h2>{col.title}</h2>
                <span className="chips__count">{by(col.status).length}</span>
              </header>
              <div className="board__list">
                {by(col.status).length === 0 ? (
                  <EmptyState title="Nothing here" />
                ) : (
                  by(col.status).map((t) => <TaskCard key={t.id} task={t} team={team.data ?? []} />)
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal open={creating} title="New housekeeping task" onClose={() => setCreating(false)}>
        {creating && <TaskForm team={team.data ?? []} onDone={() => setCreating(false)} />}
      </Modal>
    </>
  );
}

function TaskCard({ task: t, team }: { task: HousekeepingTask; team: { id: string; name: string }[] }) {
  const { can } = useAuth();
  const canDelete = can('housekeeping.delete');
  const confirm = useConfirm();
  const setStatus = useAction(
    (status: TaskStatus) => housekeeping.setStatus(t.id, status),
    (_r, s) => (s === 'done' ? `Room ${t.room.number}: ${t.type.toLowerCase()} done` : `Room ${t.room.number}: ${labelOf(s).toLowerCase()}`),
  );
  const assign = useAction((id: string | null) => housekeeping.assign(t.id, id), 'Task assigned');
  const remove = useAction(() => housekeeping.remove(t.id), 'Task removed');

  return (
    <article className={`task task--${t.priority}`}>
      <header>
        <div>
          <b>Room {t.room.number}</b>
          <span className="muted small">
            {t.room.roomTypeName} · Floor {t.room.floor}
          </span>
        </div>
        <span className={`badge badge--task-${t.type.toLowerCase()}`}>{t.type}</span>
      </header>
      {t.notes && <p className="task__notes">{t.notes}</p>}
      <div className="task__meta">
        <span className={`prio prio--${t.priority}`}>{t.priority === 'high' ? 'High priority' : t.priority === 'low' ? 'Low priority' : 'Normal priority'}</span>
        <span className="muted small">· Room is {labelOf(t.room.status).toLowerCase()}</span>
      </div>
      <footer>
        <select value={t.assignee?.id ?? ''} onChange={(e) => assign.mutate(e.target.value || null)} aria-label={`Assign room ${t.room.number}`} disabled={t.status === 'done'}>
          <option value="">Unassigned</option>
          {team.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {t.assignee && !team.some((s) => s.id === t.assignee!.id) && <option value={t.assignee.id}>{t.assignee.name}</option>}
        </select>
        {t.status === 'pending' && (
          <button className="btn btn--sm" onClick={() => setStatus.mutate('in_progress')} disabled={setStatus.isPending}>
            <Play size={14} /> Start
          </button>
        )}
        {t.status === 'in_progress' && (
          <button className="btn btn--sm btn--primary" onClick={() => setStatus.mutate('done')} disabled={setStatus.isPending}>
            <CheckCircle2 size={14} /> Done
          </button>
        )}
        {t.status === 'done' && (
          <button className="btn btn--sm btn--ghost" onClick={() => setStatus.mutate('pending')} disabled={setStatus.isPending} title="Reopen">
            <RotateCcw size={14} /> Reopen
          </button>
        )}
        {canDelete && <button
          className="icon-btn icon-btn--sm icon-btn--danger"
          aria-label={`Delete task for room ${t.room.number}`}
          onClick={async () => {
            if (await confirm({ title: 'Delete task?', text: `Remove the ${t.type.toLowerCase()} task for room ${t.room.number}?`, confirmLabel: 'Delete', danger: true })) remove.mutate();
          }}
        >
          <Trash2 size={14} />
        </button>}
      </footer>
    </article>
  );
}

function TaskForm({ team, onDone }: { team: { id: string; name: string }[]; onDone: () => void }) {
  const rooms = useQuery({ queryKey: ['admin', 'rooms', 'all'], queryFn: () => roomsApi.list() });
  const [form, setForm] = useState({ roomId: '', type: 'Cleaning' as (typeof taskTypes)[number], priority: 'normal' as (typeof taskPriorities)[number], assigneeId: '', notes: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useAction(async () => {
    const r = validate(taskInput, { ...form, assigneeId: form.assigneeId || undefined });
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    return housekeeping.create(r.data);
  }, 'Task created');

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    save.mutate(undefined, { onSuccess: onDone, onError: (err) => setErrors((err as { fields?: FieldErrors }).fields ?? {}) });
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <Field label="Room" error={errors.roomId}>
          <select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
            <option value="">Choose a room</option>
            {rooms.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.number} · {r.roomType.name} · {labelOf(r.status)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Task" error={errors.type}>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as (typeof taskTypes)[number] })}>
            {taskTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Priority" error={errors.priority}>
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as (typeof taskPriorities)[number] })}>
            {taskPriorities.map((p) => (
              <option key={p} value={p}>
                {labelOf(p)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assign to" error={errors.assigneeId}>
          <select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
            <option value="">Unassigned</option>
            {team.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Notes" error={errors.notes}>
        <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Create task'}
        </button>
      </div>
    </form>
  );
}
