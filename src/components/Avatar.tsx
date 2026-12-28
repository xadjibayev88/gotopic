// Avatar: emoji yoki rasm (galereyadan yuklangan yoki Google profil rasmi).
import { Art3D } from '../nx/Art3D';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NAME_MAX, nameProblem, tidyName } from '../shared/user-name';

export const isImageAvatar = (v?: string | null) => !!v && /^(data:image\/|https:\/\/|\/api\/lb-avatar\/[\w-]+$)/.test(v);

/** `club` — «Olov klubi» bosqichi (1–4): avatar atrofida oltin halqa. */
export function Avatar({ value, size = 40, className = '', club = 0 }: { value?: string | null; size?: number; className?: string; club?: number }) {
  const v = value || '🐯';
  if (club > 0) return <span className={`av-club c${club}`} style={{ width: size, height: size }}><Avatar value={value} size={size} className={className} /></span>;
  if (isImageAvatar(v)) return <img className={`avatar-img ${className}`} src={v} alt="" width={size} height={size} referrerPolicy="no-referrer" />;
  return (
    <span className={`avatar-emoji ${className}`} style={{ fontSize: Math.round(size * 0.72) }}>
      {v}
    </span>
  );
}

const PRESETS = ['🐯', '😺', '😸', '😻', '😼', '🙀', '🦊', '🐼', '🐨', '🐯', '🦁', '🐰', '🐻', '🐸', '🦄', '🐧', '🐵', '🐶', '🦉', '🐙', '👩‍🎓', '👨‍🎓', '🧑‍🎨', '🧑‍💻', '👸', '🤴', '🥷', '🧙', '🥐', '🗼', '🇰🇷', '🇺🇿'];

/** Rasmni kvadrat qilib qirqib, 192×192 JPEG ga kichraytiradi (~15 KB) — sinxronlash uchun yengil. */
async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error('img'));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement('canvas');
    c.width = c.height = 192;
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 192, 192);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Profildagi qalamcha: username va avatar bitta oynada. `onRename` — null qaytsa saqlandi, aks holda xato matni. */
export function ProfileEditor({ name, value, googlePhoto, onRename, onPick, onClose }: { name: string; value?: string; googlePhoto?: string | null; onRename: (name: string) => Promise<string | null>; onPick: (v: string) => void; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState(name);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Yozilgan, lekin hali saqlanmagan ism bo'lsa, avatar tanlash oynani yopib uni yo'qotmaydi.
  const pick = (v: string) => {
    onPick(v);
    if (tidyName(draft) === name) onClose();
  };
  const save = async () => {
    if (saving) return;
    const next = tidyName(draft);
    const problem = nameProblem(next);
    setNameErr(problem);
    if (problem) return;
    setSaving(true);
    const failed = await onRename(next);
    setSaving(false);
    if (failed) setNameErr(failed);
    else onClose();
  };
  // Portal: oyna sahifadagi shisha kartochkalar ostida qolib ketmasligi uchun body ga chiqariladi.
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet avatar-sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Profilni tahrirlash</h3>
        <Art3D kind="star" size={84} className="sh-art" />
        <form className="name-form" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <label htmlFor="pf-name">Username</label>
          <div>
            <input
              id="pf-name"
              className="text-input"
              value={draft}
              maxLength={NAME_MAX}
              placeholder="Ismingiz"
              autoComplete="nickname"
              autoCapitalize="words"
              spellCheck={false}
              enterKeyHint="done"
              aria-invalid={!!nameErr}
              aria-describedby="pf-name-note"
              onChange={(e) => { setDraft(e.target.value); setNameErr(null); }}
            />
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</button>
          </div>
          <p id="pf-name-note" className={nameErr ? 'auth-error' : 'muted'} role={nameErr ? 'alert' : undefined}>
            {nameErr ?? "Turnir va do'stlaringiz ro'yxatida shu ism ko'rinadi."}
          </p>
        </form>
        <h4>Avatarni tanlang</h4>
        <div className="avatar-actions">
          <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
            Galereyadan rasm
          </button>
          {googlePhoto && (
            <button type="button" className="btn btn-ghost" onClick={() => pick(googlePhoto)}>
              <Avatar value={googlePhoto} size={22} /> Google rasmi
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (f.size > 15 * 1024 * 1024) return setErr('Rasm juda katta (15 MB dan kichik bo\'lsin)');
            try {
              pick(await toAvatar(f));
            } catch {
              setErr("Rasmni ochib bo'lmadi — boshqa rasm tanlang");
            }
          }}
        />
        {err && <p className="auth-error">{err}</p>}
        <div className="avatar-grid">
          {PRESETS.map((p) => (
            <button key={p} type="button" className={`avatar-opt ${p === value ? 'on' : ''}`} onClick={() => pick(p)} aria-label={`Avatar ${p}`}>
              {p}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-text" onClick={onClose}>
          Bekor qilish
        </button>
      </div>
    </div>,
    document.body,
  );
}
