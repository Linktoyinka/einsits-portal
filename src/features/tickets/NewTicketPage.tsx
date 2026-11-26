import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { CATEGORIES, DEVICE_TYPE_LABEL, PRIORITIES, PRIORITY_HELP, PRIORITY_LABEL, type Category, type DeviceType, type Priority } from '../../../shared/models';
import { BUSINESS_DAY_MIN, SLA_TARGETS } from '../../../shared/sla';
import { LIMITS, isValidFileName, validateNewTicket } from '../../../shared/validation';
import { errorMessage, fieldErrors, useCreateTicketMutation, useGetDevicesQuery } from '../../app/api';
import { useAppDispatch } from '../../app/store';
import { showToast } from '../../app/uiSlice';
import { useDirectory } from '../../app/usePeople';
import { IconBack, IconClose, IconPaperclip } from '../../components/icons';

const TYPE_ORDER: DeviceType[] = ['workstation', 'laptop', 'printer', 'server', 'firewall', 'licence'];

function hours(min: number) {
  if (min < 60) return `${min} minutes`;
  if (min % BUSINESS_DAY_MIN === 0) {
    const d = min / BUSINESS_DAY_MIN;
    return d === 1 ? '1 business day' : `${d} business days`;
  }
  const h = min / 60;
  return h === 1 ? '1 business hour' : `${h} business hours`;
}

export default function NewTicketPage() {
  const dir = useDirectory();
  const { data: devices } = useGetDevicesQuery();
  const [create, { isLoading, error }] = useCreateTicketMutation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const formRef = useRef<HTMLFormElement>(null);

  const [companyId, setCompanyId] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [deviceId, setDeviceId] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const scopeCompany = dir.isTech ? companyId : dir.me?.companyId;
  const grouped = useMemo(() => {
    const mine = (devices ?? []).filter((d) => d.companyId === scopeCompany);
    return TYPE_ORDER.map((type) => ({
      type,
      items: mine
        .filter((d) => d.type === type)
        .sort((a, b) => Number(b.assignedTo === dir.me?.id) - Number(a.assignedTo === dir.me?.id) || a.id.localeCompare(b.id)),
    })).filter((g) => g.items.length);
  }, [devices, scopeCompany, dir.me?.id]);

  const serverFields = fieldErrors(error);
  const shown = { ...serverFields, ...errors };

  function describedBy(name: string, help?: string) {
    return [help, shown[name] ? `${name}-error` : undefined].filter(Boolean).join(' ') || undefined;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = { subject, description, category: category || undefined, priority: priority || undefined, deviceId: deviceId || undefined, attachments: files };
    const found = validateNewTicket(input);
    if (dir.isTech && !companyId) found.companyId = 'Choose a client.';
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    try {
      const t = await create({ ...input, category: category as Category, priority: priority as Priority, companyId: dir.isTech ? companyId : undefined }).unwrap();
      dispatch(showToast(`Ticket #${t.id} raised. The service desk has it.`));
      navigate(`/tickets/${t.id}`);
    } catch {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const names = [...files, ...Array.from(list, (f) => f.name)];
    if (names.length > LIMITS.attachmentsMax || !names.every(isValidFileName)) {
      setErrors((x) => ({ ...x, attachments: `Attach up to ${LIMITS.attachmentsMax} files with plain names.` }));
      return;
    }
    setErrors(({ attachments: _a, ...rest }) => rest);
    setFiles(names);
  }

  const err = (name: string) =>
    shown[name] ? (
      <p className="field-error" id={`${name}-error`}>
        {shown[name]}
      </p>
    ) : null;

  return (
    <div className="page page-form">
      <Link to="/tickets" className="back">
        <IconBack /> Tickets
      </Link>
      <h1>New ticket</h1>
      <p className="page-sub">Tell us what is wrong. A technician will pick it up within the response time for the priority you choose.</p>

      <form ref={formRef} className="form" onSubmit={submit} noValidate>
        {error && !Object.keys(serverFields).length && (
          <p className="form-error" role="alert">
            {errorMessage(error)}
          </p>
        )}
        {Object.keys(shown).length > 0 && (
          <p className="sr-only" role="alert">
            {Object.keys(shown).length} fields need attention.
          </p>
        )}

        {dir.isTech && (
          <div className="field">
            <label htmlFor="companyId">Client</label>
            <select id="companyId" value={companyId} aria-invalid={!!shown.companyId} aria-describedby={describedBy('companyId')} onChange={(e) => (setCompanyId(e.target.value), setDeviceId(''))}>
              <option value="">Choose a client</option>
              {dir.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {err('companyId')}
          </div>
        )}

        <div className="field">
          <label htmlFor="subject">Summary</label>
          <input id="subject" value={subject} maxLength={LIMITS.subjectMax} autoComplete="off" placeholder="For example: Outlook keeps asking for my password" aria-invalid={!!shown.subject} aria-describedby={describedBy('subject')} onChange={(e) => setSubject(e.target.value)} />
          {err('subject')}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" value={category} aria-invalid={!!shown.category} aria-describedby={describedBy('category')} onChange={(e) => setCategory(e.target.value as Category)}>
              <option value="">Choose a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {err('category')}
          </div>
          <div className="field">
            <label htmlFor="deviceId">Affected device</label>
            <select id="deviceId" value={deviceId} aria-describedby={describedBy('deviceId', 'device-help')} aria-invalid={!!shown.deviceId} onChange={(e) => setDeviceId(e.target.value)} disabled={dir.isTech && !companyId}>
              <option value="">Not about one device</option>
              {grouped.map((g) => (
                <optgroup key={g.type} label={DEVICE_TYPE_LABEL[g.type] + 's'}>
                  {g.items.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id} · {d.model}
                      {d.assignedTo === dir.me?.id ? ' (yours)' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="field-help" id="device-help">
              Optional. Helps the technician connect to the right machine.
            </p>
            {err('deviceId')}
          </div>
        </div>

        <fieldset className="field prio-field" aria-describedby={shown.priority ? 'priority-error' : undefined}>
          <legend>How urgent is it?</legend>
          <div className="prio-options">
            {PRIORITIES.map((p) => (
              <label key={p} className={priority === p ? 'prio-option on' : 'prio-option'}>
                <input type="radio" name="priority" value={p} checked={priority === p} onChange={() => setPriority(p)} aria-invalid={!!shown.priority} />
                <span className="prio-option-title">
                  {p} {PRIORITY_LABEL[p]}
                </span>
                <span className="prio-option-help">{PRIORITY_HELP[p]}</span>
                <span className="prio-option-sla">First response within {hours(SLA_TARGETS[p].response)}</span>
              </label>
            ))}
          </div>
          {err('priority')}
        </fieldset>

        <div className="field">
          <label htmlFor="description">What happened?</label>
          <textarea id="description" rows={6} value={description} maxLength={LIMITS.descriptionMax} aria-invalid={!!shown.description} aria-describedby={describedBy('description', 'desc-help')} onChange={(e) => setDescription(e.target.value)} />
          <p className="field-help" id="desc-help">
            Include any error message, when it started and what you have already tried.
          </p>
          {err('description')}
        </div>

        <div className="field">
          <span className="label">Attachments</span>
          {files.length > 0 && (
            <ul className="attachments attachments-edit">
              {files.map((f) => (
                <li key={f}>
                  <IconPaperclip width={13} height={13} /> {f}
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove ${f}`} onClick={() => setFiles(files.filter((x) => x !== f))}>
                    <IconClose width={12} height={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="btn btn-ghost file-btn">
            <IconPaperclip /> Add screenshots or files
            <input type="file" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} aria-describedby={describedBy('attachments')} />
          </label>
          {err('attachments')}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={isLoading}>
            {isLoading ? 'Sending…' : 'Raise ticket'}
          </button>
          <Link to="/tickets" className="btn btn-ghost">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
