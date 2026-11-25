import { useRef, useState } from 'react';
import { ApiError } from './api.js';
import { useApp } from './app.jsx';
import { errorText } from './util.js';

export function DialogHead({ title, sub }) {
  const { closeModal } = useApp();
  return (
    <div className="dlg-head">
      <div>
        <h2>{title}</h2>
        {sub && <p className="muted">{sub}</p>}
      </div>
      <button className="icon-btn" type="button" aria-label="Close" onClick={closeModal}>×</button>
    </div>
  );
}

function Field({ f, error }) {
  const id = `f-${f.name}`;
  const common = {
    id, name: f.name, required: !!f.required, defaultValue: f.value ?? '',
    'aria-describedby': `${id}-err`, 'aria-invalid': error ? 'true' : undefined,
  };
  let input;
  if (f.type === 'select') {
    input = (
      <select {...common}>
        {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else if (f.type === 'textarea') {
    input = <textarea {...common} rows={f.rows || 4} minLength={f.minlength} maxLength={f.maxlength} placeholder={f.placeholder} />;
  } else {
    input = (
      <input
        {...common} type={f.type || 'text'} min={f.min} max={f.max} minLength={f.minlength} maxLength={f.maxlength}
        placeholder={f.placeholder} autoComplete={f.autocomplete || 'off'}
      />
    );
  }
  return (
    <div className={`field${f.half ? ' half' : ''}`}>
      <label htmlFor={id}>{f.label}</label>
      {input}
      {f.hint && <p className="hint">{f.hint}</p>}
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}

/**
 * Generic form dialog. fields: [{name,label,type,required,min,max,minlength,maxlength,options,hint,value,half}]
 * onSubmit(values) may throw ApiError; field errors from the API render under the input.
 * extra(formRef) renders above the form, footer renders under the buttons.
 */
export function FormModal({ title, sub, fields, submitLabel, onSubmit, extra, footer }) {
  const { closeModal } = useApp();
  const formRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setBanner('');
    const form = formRef.current;
    for (const f of fields) {
      const el = form.elements[f.name];
      if (!el.checkValidity()) {
        setErrors({ [f.name]: el.validationMessage });
        el.focus();
        return;
      }
    }
    const values = Object.fromEntries(fields.map((f) => [f.name, form.elements[f.name].value]));
    setBusy(true);
    try {
      await onSubmit(values);
      closeModal();
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.errors?.length) {
        const placed = {}; const rest = [];
        for (const { field, message } of err.errors) {
          if (fields.some((f) => f.name === field)) placed[field] = message; else rest.push(message);
        }
        setErrors(placed);
        if (rest.length) setBanner(rest.join(' '));
      } else {
        setBanner(errorText(err));
      }
    }
  }

  return (
    <div className="dlg-body">
      <DialogHead title={title} sub={sub} />
      {extra?.(formRef)}
      <form className="form" ref={formRef} onSubmit={submit} noValidate>
        {fields.map((f) => <Field key={f.name} f={f} error={errors[f.name]} />)}
        {banner && <p className="form-error" role="alert">{banner}</p>}
        <div className="dlg-actions">
          <button className="btn btn-ghost" type="button" onClick={closeModal}>Cancel</button>
          <button className="btn btn-primary" type="submit" disabled={busy}>{submitLabel}</button>
        </div>
        {footer}
      </form>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel, danger, onConfirm }) {
  const { closeModal } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true); setError('');
    try { await onConfirm(); closeModal(); } catch (err) { setError(errorText(err)); setBusy(false); }
  }
  return (
    <div className="dlg-body">
      <DialogHead title={title} />
      <p>{message}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dlg-actions">
        <button className="btn btn-ghost" type="button" onClick={closeModal}>Cancel</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} type="button" disabled={busy} onClick={go}>{confirmLabel}</button>
      </div>
    </div>
  );
}
