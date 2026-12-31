import { useIonRouter, useIonViewWillEnter, useIonViewWillLeave } from '@ionic/react';
import { HATS, PATTERNS, parseSkin, skinCode, type CharacterId, type Skin } from '@fgmo/shared';
import { useEffect, useRef, useState } from 'react';
import type { SkinPreview } from '../../../game/SkinPreview';
import { useT } from '../../../i18n/useT';
import { settings, updateSettings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';
import { useNotify } from '../../../utils/useNotify';

export const COLORS = ['f4f5f7', '23262d', 'e5383b', 'ff7a1a', 'ffc53d', '2fb344', '12b5a5', '1f6feb', '7048e8', 'f05fa8', '8a5a34', '8d96a5'] as const;
/** Skins kept on the device. */
export const MAX_SKINS = 12;
const FIRST: Skin = { main: '1f6feb', accent: 'ffc53d', pattern: 'stripes', hat: 'crown', hatColor: 'ffc53d' };
const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export function useSkins() {
  const t = useT();
  const router = useIonRouter();
  const notify = useNotify();
  const { skin, skins, character: chosen } = useStore(settings);
  const character = chosen ?? 'gael';
  /** What the preview shows. null = the original look. */
  const [draft, setDraft] = useState<Skin | null>(() => parseSkin(settings.get().skin));
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const preview = useRef<Promise<SkinPreview> | null>(null);
  const code = draft ? skinCode(draft) : '';

  useIonViewWillEnter(() => { setDraft(parseSkin(settings.get().skin)); setVisible(true); });
  useIonViewWillLeave(() => setVisible(false));

  // Ionic keeps pages mounted: the 3D view lives only while this one is on screen.
  useEffect(() => {
    const place = host.current;
    if (!visible || !place) return;
    setStatus('loading');
    let gone = false;
    const made = import('../../../game/SkinPreview').then(({ SkinPreview: Preview }) => { if (gone) throw new Error('left'); return new Preview(place); });
    preview.current = made;
    return () => { gone = true; preview.current = null; void made.then((p) => p.dispose()).catch(() => undefined); };
  }, [visible]);
  useEffect(() => {
    const now = preview.current;
    if (!visible || !now) return;
    let current = true;
    void now.then((p) => p.show(character, code)).then(() => { if (current) setStatus('ready'); }).catch((e: unknown) => { if (current) { console.error('[skins] no preview', e); setStatus('failed'); } });
    return () => { current = false; };
  }, [visible, character, code]);

  const saved = code === '' || skins.includes(code);
  return {
    t, character, draft, code, skin, skins, host, status, saved, full: !saved && skins.length >= MAX_SKINS,
    setCharacter: (c: CharacterId) => { if (c !== character) setStatus('loading'); updateSettings({ character: c }); },
    create: () => setDraft(FIRST),
    change: (patch: Partial<Skin>) => setDraft((d) => ({ ...(d ?? FIRST), ...patch })),
    surprise: () => setDraft({ main: any(COLORS), accent: any(COLORS), pattern: any(PATTERNS), hat: any(HATS), hatColor: any(COLORS) }),
    /** Keeps it, and wears it from now on. */
    save: () => {
      updateSettings({ skin: code, ...(!saved && { skins: [code, ...skins] }) });
      notify.say('skinSaved');
    },
    wear: (c: string) => { setDraft(parseSkin(c)); updateSettings({ skin: c }); },
    remove: () => notify.confirm('confirmSkinDelete', () => {
      updateSettings({ skins: skins.filter((s) => s !== code), ...(skin === code && { skin: '' }) });
      setDraft(null);
    }),
    back: () => router.push('/', 'back', 'replace'),
  };
}
export type SkinsVM = ReturnType<typeof useSkins>;
