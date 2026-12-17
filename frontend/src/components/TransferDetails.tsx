import { useState } from 'react';

export type LockedDetails = { iv: string; data: string };
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

export async function lockDetails(text: string) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  return {
    secret: encode(new Uint8Array(await crypto.subtle.exportKey('raw', key))),
    locked: { iv: encode(iv), data: encode(new Uint8Array(bytes)) },
  };
}

export async function unlockDetails(locked: LockedDetails, secret: string) {
  const key = await crypto.subtle.importKey('raw', decode(secret.trim()), 'AES-GCM', false, ['decrypt']);
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(locked.iv) }, key, decode(locked.data));
  return new TextDecoder().decode(bytes);
}

export function TransferEditor({ locked, change }: { locked?: LockedDetails; change: (value?: LockedDetails) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Awaited<ReturnType<typeof lockDetails>>>();
  return <div className="grid gap-2 text-sm">
    <strong>Bank transfer details</strong>
    {locked ? <button type="button" onClick={() => change()}>Remove encrypted details</button> :
      pending ? <>
        <p>Save this key privately and send it separately to trusted recipients. Anyone with the key can read the details. Lost keys cannot be recovered.</p>
        <input readOnly aria-label="Transfer access key" className="w-full border rounded p-2" value={pending.secret} onFocus={e => e.target.select()} />
        <button type="button" onClick={() => { change(pending.locked); setPending(undefined); }}>I saved my key. Attach encrypted details</button>
      </> : <>
        <label>Beneficiary, bank, account number and IFSC only
          <textarea autoComplete="off" spellCheck={false} className="w-full border rounded p-2" rows={4} maxLength={400} value={text} onChange={e => setText(e.target.value)} />
        </label>
        <button type="button" disabled={!text.trim()} onClick={async () => {
          try { setPending(await lockDetails(text.trim())); setText(''); setError(''); }
          catch { setError('Encryption unavailable. Use a supported browser over HTTPS.'); }
        }}>Encrypt and generate key</button>
      </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function TransferViewer({ locked }: { locked: LockedDetails }) {
  const [key, setKey] = useState('');
  const [result, setResult] = useState('');
  return <section><h2>Bank transfer</h2>
    {result ? <><p>{result}</p><button onClick={() => setResult('')}>Hide details</button></> :
      <><label>Access key from the profile owner
        <input type="password" autoComplete="off" className="w-full rounded border p-2 bg-transparent" maxLength={64} value={key} onChange={e => setKey(e.target.value)} />
      </label>
      <button disabled={!key} onClick={async () => {
        try { setResult(await unlockDetails(locked, key)); }
        catch { setResult('Unable to unlock. Check the key with the owner.'); }
        setKey('');
      }}>Unlock details</button></>}
  </section>;
}
