import { useId, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Ticket, type TicketEvent, type TicketPatch } from '../../../shared/models';
import { resolutionClock, responseClock, type SlaClock } from '../../../shared/sla';
import { LIMITS, isValidFileName } from '../../../shared/validation';
import { errorMessage, useAddReplyMutation, useGetTicketQuery, useUpdateTicketMutation } from '../../app/api';
import { useAppDispatch } from '../../app/store';
import { showToast } from '../../app/uiSlice';
import { useDirectory } from '../../app/usePeople';
import { formatFull, initials, relativeTime } from '../../components/format';
import { IconArrowUp, IconBack, IconCheck, IconClose, IconLock, IconPaperclip } from '../../components/icons';
import { PriorityMark, SlaTimer, StatusText } from '../../components/TicketBits';
import { useNow } from '../../components/useNow';

function Attachments({ files }: { files?: string[] }) {
  if (!files?.length) return null;
  return (
    <ul className="attachments" aria-label="Attachments">
      {files.map((f) => (
        <li key={f}>
          <IconPaperclip width={13} height={13} />
          {f}
        </li>
      ))}
    </ul>
  );
}

function EventItem({ e, ticket, now, clientView }: { e: TicketEvent; ticket: Ticket; now: Date; clientView: boolean }) {
  const dir = useDirectory();
  const who = dir.name(e.authorId);
  const when = (
    <time dateTime={e.at} title={formatFull(e.at)}>
      {relativeTime(e.at, now)}
    </time>
  );
  if (e.type === 'created' || e.type === 'reply' || e.type === 'note') {
    const person = dir.personById.get(e.authorId);
    const staff = person?.role === 'technician';
    return (
      <li className={`msg ${e.type === 'note' ? 'msg-note' : ''}`}>
        <span className={staff ? 'avatar avatar-tech' : 'avatar'} aria-hidden="true">
          {initials(who)}
        </span>
        <div className="msg-body">
          <p className="msg-head">
            <strong>{who}</strong>
            {staff && <span className="muted"> EinsITS</span>}
            <span className="muted"> · {e.type === 'created' ? `opened this ticket via ${ticket.source}` : e.type === 'note' ? 'internal note' : 'replied'} · </span>
            {when}
          </p>
          {e.type === 'note' && (
            <p className="note-flag">
              <IconLock width={13} height={13} /> Only EinsITS staff can see this note.
            </p>
          )}
          <p className="msg-text">{e.body}</p>
          <Attachments files={e.attachments} />
        </div>
      </li>
    );
  }
  let text: string;
  switch (e.type) {
    case 'status': {
      const to = e.to as keyof typeof STATUS_LABEL;
      text = `changed status to ${clientView && to === 'waiting' ? 'Waiting on you' : STATUS_LABEL[to]}`;
      break;
    }
    case 'assigned':
      text = e.to ? (e.to === e.authorId ? 'took this ticket' : `assigned it to ${dir.name(e.to)}`) : 'removed the assignee';
      break;
    case 'priority':
      text = `changed priority from ${e.from} to ${e.to}`;
      break;
    default:
      text = 'escalated to the senior technician on call';
  }
  return (
    <li className="activity">
      <span className="activity-dot" aria-hidden="true" />
      <span>
        <strong>{who}</strong> {text} · {when}
      </span>
    </li>
  );
}

function ClockRow({ clock }: { clock: SlaClock }) {
  const used = clock.targetMin - clock.remainingMin;
  const pct = Math.max(0, Math.min(100, (used / clock.targetMin) * 100));
  return (
    <div className="clock-row">
      <div className="clock-line">
        <span>{clock.kind === 'response' ? 'First response' : 'Resolution'}</span>
        <SlaTimer clock={clock} />
      </div>
      <div className={`meter meter-${clock.state}`} aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="clock-due muted">
        {clock.state === 'met' || clock.state === 'missed' ? 'Target was' : 'Due'} {formatFull(clock.dueAt)}
        {clock.state === 'paused' && ' (moves while paused)'}
      </p>
    </div>
  );
}

function Composer({ ticket, isTech }: { ticket: Ticket; isTech: boolean }) {
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [fileError, setFileError] = useState<string>();
  const [addReply, { isLoading, error, reset }] = useAddReplyMutation();
  const fileRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const dispatch = useAppDispatch();

  function addFiles(list: FileList | null) {
    if (!list) return;
    const names = [...files, ...Array.from(list, (f) => f.name)];
    if (names.length > LIMITS.attachmentsMax) return setFileError(`Attach up to ${LIMITS.attachmentsMax} files.`);
    if (!names.every(isValidFileName)) return setFileError('Rename the file without special characters and try again.');
    setFileError(undefined);
    setFiles(names);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await addReply({ id: ticket.id, reply: { body, internal: mode === 'note', attachments: files } }).unwrap();
      setBody('');
      setFiles([]);
      if (fileRef.current) fileRef.current.value = '';
      dispatch(showToast(mode === 'note' ? 'Internal note added.' : 'Reply sent.'));
    } catch {
      /* shown below */
    }
  }

  return (
    <form className={`composer ${mode === 'note' ? 'composer-note' : ''}`} onSubmit={submit} aria-label="Add to this ticket">
      {isTech && (
        <div className="seg" role="radiogroup" aria-label="Message type">
          <label className={mode === 'reply' ? 'on' : ''}>
            <input type="radio" name={`${id}-mode`} value="reply" checked={mode === 'reply'} onChange={() => setMode('reply')} />
            Reply to client
          </label>
          <label className={mode === 'note' ? 'on' : ''}>
            <input type="radio" name={`${id}-mode`} value="note" checked={mode === 'note'} onChange={() => setMode('note')} />
            <IconLock width={13} height={13} /> Internal note
          </label>
        </div>
      )}
      <label htmlFor={`${id}-body`} className="sr-only">
        {mode === 'note' ? 'Internal note' : 'Reply'}
      </label>
      <textarea
        id={`${id}-body`}
        rows={4}
        value={body}
        maxLength={LIMITS.replyMax}
        onChange={(e) => {
          setBody(e.target.value);
          if (error) reset();
        }}
        placeholder={mode === 'note' ? 'Notes for the EinsITS team. The client never sees these.' : isTech ? 'Write to the client…' : 'Add a reply for the service desk…'}
      />
      {files.length > 0 && (
        <ul className="attachments attachments-edit" aria-label="Files to attach">
          {files.map((f) => (
            <li key={f}>
              <IconPaperclip width={13} height={13} />
              {f}
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove ${f}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                <IconClose width={12} height={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {(fileError || error) && (
        <p className="form-error" role="alert">
          {fileError ?? errorMessage(error)}
        </p>
      )}
      <div className="composer-actions">
        <label className="btn btn-ghost file-btn">
          <IconPaperclip /> Attach
          <input ref={fileRef} type="file" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
        </label>
        <span className="muted composer-hint">File names only are kept in this demo.</span>
        <button type="submit" className="btn btn-primary" disabled={isLoading || !body.trim()}>
          {mode === 'note' ? 'Add note' : 'Send reply'}
        </button>
      </div>
    </form>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const ticketId = Number(id);
  const { data: t, isLoading, error } = useGetTicketQuery(ticketId, { skip: !Number.isFinite(ticketId) });
  const [update] = useUpdateTicketMutation();
  const dir = useDirectory();
  const now = useNow();
  const dispatch = useAppDispatch();
  const fieldId = useId();

  if (isLoading) return <div className="page page-loading" aria-busy="true" />;
  if (error || !t) {
    return (
      <div className="page page-narrow">
        <h1>Ticket not available</h1>
        <p>{errorMessage(error, 'This ticket does not exist.')}</p>
        <Link to="/tickets">Back to tickets</Link>
      </div>
    );
  }

  const isTech = dir.isTech;
  const company = dir.companyById.get(t.companyId);
  const response = responseClock(t, now);
  const resolution = resolutionClock(t, now);
  const closed = t.status === 'resolved' || t.status === 'closed';

  async function patch(p: TicketPatch, done: string) {
    try {
      await update({ id: t!.id, patch: p }).unwrap();
      dispatch(showToast(done));
    } catch (e) {
      dispatch(showToast(errorMessage(e, 'That change did not save.'), 'error'));
    }
  }

  return (
    <div className="page page-wide ticket-page">
      <Link to="/tickets" className="back">
        <IconBack /> Tickets
      </Link>
      <header className="ticket-head">
        <h1>{t.subject}</h1>
        <p className="ticket-meta">
          <span>#{t.id}</span>
          <StatusText status={t.status} clientView={!isTech} />
          <PriorityMark priority={t.priority} showLabel />
          {t.escalated && <span className="tag-escalated">Escalated</span>}
          <span className="muted">
            {isTech && company ? `${company.short} · ` : ''}opened {relativeTime(t.createdAt, now)} by {dir.name(t.requesterId)}
          </span>
        </p>
      </header>

      <div className="ticket-layout">
        <section className="thread" aria-label="Conversation and activity">
          <ol className="events">
            {t.events.map((e) => (
              <EventItem key={e.id} e={e} ticket={t} now={now} clientView={!isTech} />
            ))}
          </ol>
          {t.status === 'closed' && !isTech ? (
            <p className="callout">This ticket is closed. Raise a new ticket if the problem comes back.</p>
          ) : (
            <Composer ticket={t} isTech={isTech} />
          )}
        </section>

        <aside className="ticket-side" aria-label="Ticket details">
          <section className="side-block">
            <h2>Service level</h2>
            <ClockRow clock={response} />
            <ClockRow clock={resolution} />
          </section>

          <section className="side-block">
            <h2>Details</h2>
            <dl className="props">
              <dt>
                <label htmlFor={`${fieldId}-status`}>Status</label>
              </dt>
              <dd>
                {isTech ? (
                  <select id={`${fieldId}-status`} value={t.status} onChange={(e) => patch({ status: e.target.value as Ticket['status'] }, `Status set to ${STATUS_LABEL[e.target.value as Ticket['status']]}.`)}>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span id={`${fieldId}-status`}>
                    <StatusText status={t.status} clientView />
                  </span>
                )}
              </dd>
              <dt>
                <label htmlFor={`${fieldId}-prio`}>Priority</label>
              </dt>
              <dd>
                {isTech ? (
                  <select id={`${fieldId}-prio`} value={t.priority} onChange={(e) => patch({ priority: e.target.value as Ticket['priority'] }, `Priority set to ${e.target.value}.`)}>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p} {PRIORITY_LABEL[p]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span id={`${fieldId}-prio`}>
                    <PriorityMark priority={t.priority} showLabel />
                  </span>
                )}
              </dd>
              <dt>
                <label htmlFor={`${fieldId}-assignee`}>Assignee</label>
              </dt>
              <dd>
                {isTech ? (
                  <select id={`${fieldId}-assignee`} value={t.assigneeId ?? ''} onChange={(e) => patch({ assigneeId: e.target.value || null }, e.target.value ? `Assigned to ${dir.name(e.target.value)}.` : 'Assignee removed.')}>
                    <option value="">Unassigned</option>
                    {dir.technicians.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span id={`${fieldId}-assignee`}>{dir.name(t.assigneeId)}</span>
                )}
              </dd>
              <dt>Category</dt>
              <dd>{t.category}</dd>
              <dt>Device</dt>
              <dd>{t.deviceId ? <Link to={`/devices/${t.deviceId}`}>{t.deviceId}</Link> : <span className="muted">None</span>}</dd>
              <dt>Requester</dt>
              <dd>{dir.name(t.requesterId)}</dd>
              {isTech && (
                <>
                  <dt>Client</dt>
                  <dd>{company?.name}</dd>
                </>
              )}
            </dl>
          </section>

          <section className="side-actions">
            {isTech && !closed && (
              <>
                <button type="button" className="btn btn-primary" onClick={() => patch({ status: 'resolved' }, 'Ticket resolved. The client has been notified.')}>
                  <IconCheck /> Resolve
                </button>
                <button type="button" className="btn" disabled={t.escalated} onClick={() => patch({ escalate: true }, 'Escalated to the senior technician on call.')}>
                  <IconArrowUp /> {t.escalated ? 'Escalated' : 'Escalate'}
                </button>
                {!t.assigneeId && dir.me && (
                  <button type="button" className="btn" onClick={() => patch({ assigneeId: dir.me!.id }, 'You took this ticket.')}>
                    Take it
                  </button>
                )}
              </>
            )}
            {!isTech && t.status === 'resolved' && (
              <>
                <button type="button" className="btn btn-primary" onClick={() => patch({ status: 'closed' }, 'Thanks. The ticket is closed.')}>
                  <IconCheck /> Confirm fixed
                </button>
                <button type="button" className="btn" onClick={() => patch({ status: 'open' }, 'Ticket reopened. The service desk has been told.')}>
                  Still a problem
                </button>
              </>
            )}
            {isTech && closed && (
              <button type="button" className="btn" onClick={() => patch({ status: 'open' }, 'Ticket reopened.')}>
                Reopen
              </button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
