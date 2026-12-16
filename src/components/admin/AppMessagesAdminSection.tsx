import React, { useEffect, useState } from 'react';
import { auth } from '../../lib/firebase';

/**
 * Admin: create, edit and remove in-app messages (promotions / announcements).
 * Messages are stored by the server (POST /api/admin/app-messages) and shown by
 * <AppMessagePopup /> on the website and in the Android app. No app update is needed per message.
 */

interface AdminMessage {
  id?: string;
  title: string;
  body: string;
  image: string;
  buttonText: string;
  buttonLink: string;
  startAt: string; // yyyy-mm-dd
  endAt: string;   // yyyy-mm-dd
  platforms: string[];
  active: boolean;
  priority: number;
  updatedAt?: string;
}

const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const plusDays = (n: number) => new Date(Date.now() + 5.5 * 3600 * 1000 + n * 86400000).toISOString().slice(0, 10);

const EMPTY: AdminMessage = {
  title: '', body: '', image: '', buttonText: '', buttonLink: '',
  startAt: today(), endAt: plusDays(7), platforms: ['app', 'web'], active: true, priority: 0,
};

const LINK_PRESETS = [
  { label: 'No button link', value: '' },
  { label: 'Play hub', value: '/play-zone' },
  { label: 'Daily puzzles', value: '/play-zone/puzzles' },
  { label: 'Play the animal bots', value: '/play' },
  { label: 'Leaderboard', value: '/play-zone/leaderboard' },
  { label: 'Titles (Rewards)', value: '/rewards' },
  { label: 'Tournament registration', value: '/tournament-registration' },
  { label: 'Book a free demo', value: '/book-free-trial' },
  { label: 'Kids chess classes', value: '/online-chess-classes-for-kids' },
];

const inputCls = 'w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500';
const labelCls = 'block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5';

async function api(path: string, init?: RequestInit) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as admin.');
  const token = await user.getIdToken();
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(init && init.headers ? init.headers : {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
  return data;
}

/** Shrinks an uploaded image so it loads fast in the app (max 1080 px wide, under ~600 KB). */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not an image.'));
      img.onload = () => {
        const scale = Math.min(1, 1080 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Image processing is not available.')); return; }
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let quality = 0.85;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 800000 && quality > 0.4) {
          quality -= 0.1;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > 800000) { reject(new Error('Image is too large even after shrinking. Try a smaller one.')); return; }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function AppMessagesAdminSection() {
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [form, setForm] = useState<AdminMessage>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/admin/app-messages');
      setMessages(data.messages || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (patch: Partial<AdminMessage>) => setForm((f) => ({ ...f, ...patch }));

  const togglePlatform = (p: string) => {
    const has = form.platforms.includes(p);
    set({ platforms: has ? form.platforms.filter((x) => x !== p) : form.platforms.concat(p) });
  };

  const onImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try { set({ image: await compressImage(file) }); } catch (err: any) { setError(err.message); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!form.title.trim() && !form.image) { setError('Add a title or an image.'); return; }
    if (!form.platforms.length) { setError('Choose where it shows: App, Website or both.'); return; }
    if (form.endAt < form.startAt) { setError('The end date is before the start date.'); return; }
    setSaving(true);
    try {
      await api('/api/admin/app-messages', { method: 'POST', body: JSON.stringify(form) });
      setNotice(form.id ? 'Message updated.' : 'Message published. Players will see it the next time they open ChessMed.');
      setForm({ ...EMPTY, startAt: today(), endAt: plusDays(7) });
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const edit = (m: AdminMessage) => { setForm({ ...EMPTY, ...m }); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const remove = async (m: AdminMessage) => {
    if (!m.id) return;
    setError('');
    try {
      await api('/api/admin/app-messages/' + encodeURIComponent(m.id), { method: 'DELETE' });
      if (form.id === m.id) setForm(EMPTY);
      await load();
    } catch (err: any) { setError(err.message); }
  };

  const toggleActive = async (m: AdminMessage) => {
    setError('');
    try {
      await api('/api/admin/app-messages', { method: 'POST', body: JSON.stringify({ ...m, active: !m.active }) });
      await load();
    } catch (err: any) { setError(err.message); }
  };

  const status = (m: AdminMessage) => {
    const t = today();
    if (!m.active) return { text: 'Paused', cls: 'bg-slate-700 text-slate-200' };
    if (t < m.startAt) return { text: 'Scheduled', cls: 'bg-blue-500/20 text-blue-300' };
    if (t > m.endAt) return { text: 'Ended', cls: 'bg-slate-700 text-slate-300' };
    return { text: 'Live', cls: 'bg-emerald-500/20 text-emerald-300' };
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={save} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
        <div>
          <h2 className="text-lg font-black text-white">{form.id ? 'Edit message' : 'New in-app message'}</h2>
          <p className="text-sm text-slate-400 mt-1">Shows as a pop-up once per player, at most one per visit. A poster image alone is fine; title and text are optional.</p>
        </div>

        <div>
          <span className={labelCls}>Image (optional)</span>
          {form.image ? (
            <div className="space-y-2">
              <img src={form.image} alt="Message preview" className="w-full max-w-xs rounded-xl border border-slate-700" />
              <button type="button" onClick={() => set({ image: '' })} className="text-sm text-red-300 hover:text-red-200 underline">Remove image</button>
            </div>
          ) : (
            <label className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-600 px-3 py-4 text-sm text-slate-300 hover:border-emerald-500">
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onImage} className="sr-only" />
              Upload image (poster 1080 × 1350 or banner 1200 × 628)
            </label>
          )}
        </div>

        <div>
          <label htmlFor="msg-title" className={labelCls}>Title (optional)</label>
          <input id="msg-title" className={inputCls} maxLength={80} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Christmas Chess Tournament" />
        </div>
        <div>
          <label htmlFor="msg-body" className={labelCls}>Text (optional)</label>
          <textarea id="msg-body" className={inputCls} rows={3} maxLength={300} value={form.body} onChange={(e) => set({ body: e.target.value })} placeholder="Play on 25 December and win a certificate!" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="msg-btn" className={labelCls}>Button text</label>
            <input id="msg-btn" className={inputCls} maxLength={30} value={form.buttonText} onChange={(e) => set({ buttonText: e.target.value })} placeholder="Register now" />
          </div>
          <div>
            <label htmlFor="msg-preset" className={labelCls}>Button opens</label>
            <select id="msg-preset" className={inputCls} value={LINK_PRESETS.some((p) => p.value === form.buttonLink) ? form.buttonLink : '__custom'} onChange={(e) => set({ buttonLink: e.target.value === '__custom' ? 'https://' : e.target.value })}>
              {LINK_PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              <option value="__custom">Other link…</option>
            </select>
          </div>
        </div>
        {!LINK_PRESETS.some((p) => p.value === form.buttonLink) ? (
          <div>
            <label htmlFor="msg-link" className={labelCls}>Link</label>
            <input id="msg-link" className={inputCls} maxLength={300} value={form.buttonLink} onChange={(e) => set({ buttonLink: e.target.value })} placeholder="/play-zone or https://..." />
            <p className="text-xs text-slate-400 mt-1">Links outside ChessMed ask for a parent check in the app.</p>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="msg-start" className={labelCls}>Show from</label>
            <input id="msg-start" type="date" className={inputCls} value={form.startAt} onChange={(e) => set({ startAt: e.target.value })} />
          </div>
          <div>
            <label htmlFor="msg-end" className={labelCls}>Until (inclusive)</label>
            <input id="msg-end" type="date" className={inputCls} value={form.endAt} onChange={(e) => set({ endAt: e.target.value })} />
          </div>
        </div>

        <fieldset>
          <legend className={labelCls}>Show in</legend>
          <div className="flex flex-wrap gap-4 text-sm text-slate-200">
            <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" checked={form.platforms.includes('app')} onChange={() => togglePlatform('app')} /> Android app</label>
            <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" checked={form.platforms.includes('web')} onChange={() => togglePlatform('web')} /> Website</label>
            <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" checked={form.active} onChange={() => set({ active: !form.active })} /> Active</label>
          </div>
        </fieldset>

        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        {notice ? <p className="text-sm text-emerald-300">{notice}</p> : null}

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="min-h-[44px] rounded-xl bg-emerald-500 px-5 text-sm font-black text-slate-950 disabled:opacity-60">
            {saving ? 'Saving…' : form.id ? 'Save changes' : 'Publish message'}
          </button>
          {form.id ? <button type="button" onClick={() => setForm(EMPTY)} className="min-h-[44px] rounded-xl border border-slate-700 px-5 text-sm text-slate-200">Cancel edit</button> : null}
        </div>
      </form>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-black text-white">Messages</h2>
          <button type="button" onClick={load} className="min-h-[44px] rounded-xl border border-slate-700 px-4 text-sm text-slate-200">Refresh</button>
        </div>
        {loading ? <p className="text-sm text-slate-400">Loading…</p> : null}
        {!loading && !messages.length ? <p className="text-sm text-slate-400">No messages yet. Create one on the left.</p> : null}
        <ul className="space-y-3">
          {messages.map((m) => {
            const s = status(m);
            return (
              <li key={m.id} className="flex gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                {m.image ? <img src={m.image} alt="" className="h-16 w-16 flex-none rounded-lg object-cover" /> : <div className="h-16 w-16 flex-none rounded-lg bg-slate-800" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={'rounded-full px-2 py-0.5 text-[11px] font-bold ' + s.cls}>{s.text}</span>
                    <span className="text-xs text-slate-400">{m.startAt} → {m.endAt} · {m.platforms.join(' + ')}</span>
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-white">{m.title || '(image only)'}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    <button type="button" onClick={() => edit(m)} className="text-emerald-300 hover:text-emerald-200 underline">Edit</button>
                    <button type="button" onClick={() => toggleActive(m)} className="text-slate-300 hover:text-white underline">{m.active ? 'Pause' : 'Resume'}</button>
                    <button type="button" onClick={() => remove(m)} className="text-red-300 hover:text-red-200 underline">Delete</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-slate-400">Each player sees a message once. To show an updated message to everyone again, delete it and publish it as a new one.</p>
      </div>
    </div>
  );
}
