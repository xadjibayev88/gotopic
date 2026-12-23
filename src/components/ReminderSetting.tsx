// Profil → «Seriya eslatmasi»: Telegram xabari. Botdagi /eslatma_off bilan bitta sozlama. Telegram ulanmagan bo'lsa ko'rinmaydi.
import { useEffect, useState } from 'react';
import { getReminders, saveReminders } from '../engine/friends';
import { useAccount } from '../state/account';
import { Ic } from './Icons';

export function ReminderSetting() {
  const { me } = useAccount();
  const uid = me.user?.id;
  const [on, setOn] = useState<boolean | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    setOn(null);
    if (!uid) return;
    let live = true;
    void getReminders().then((r) => { if (live && r.ok && r.body.linked) setOn(r.body.on); });
    return () => { live = false; };
  }, [uid]);
  if (on === null) return null;
  const pick = async (v: boolean) => {
    setOn(v);
    setErr(false);
    const r = await saveReminders(v);
    if (!r.ok) { setOn(!v); setErr(true); }
  };
  return (
    <div className="setting theme-setting">
      <span>
        <Ic name="bell" size={18} /> Seriya eslatmasi
        <br />
        <small className="muted">{err ? "Saqlanmadi. Internetni tekshirib, qayta urinib ko'ring." : on ? 'Bugun dars qilmagan bo‘lsangiz, Telegram’da eslatamiz' : 'O‘chiq. Telegram’ga eslatma kelmaydi'}</small>
      </span>
      <div className="seg theme-seg" role="radiogroup" aria-label="Seriya eslatmasi">
        {([[true, 'Yoqiq'], [false, 'O‘chiq']] as const).map(([v, label]) => (
          <button key={label} type="button" role="radio" aria-checked={on === v} className={on === v ? 'on' : ''} onClick={() => on !== v && void pick(v)}>{label}</button>
        ))}
      </div>
    </div>
  );
}
