import { isPunishable, movelist, type CharacterId, type Move } from '@fgmo/shared';
import type { StringKey } from '../i18n/strings';
import { notation, useMoveName } from '../i18n/moveNames';
import { useT } from '../i18n/useT';
import './MoveTable.css';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function tagsOf(m: Move): StringKey[] {
  const tags: StringKey[] = [];
  if (m.on === 'launch') tags.push('tag_launch'); else if (m.on === 'knockdown') tags.push('tag_knockdown'); else if (m.on === 'crumple') tags.push('tag_crumple');
  if (m.on !== 'launch' && m.chOn === 'launch') tags.push('tag_counter');
  if (m.homing) tags.push('tag_homing');
  if (m.tornado) tags.push('tag_tornado');
  if (m.armor !== null) tags.push('tag_armor');
  if (m.unblockable) tags.push('tag_unblockable');
  if (m.engager) tags.push('tag_engager');
  return tags;
}

/** Every move with its frames. A string shows the numbers of its last hit, except the startup, which is that of the first. */
export function MoveTable({ who }: { who: CharacterId }) {
  const t = useT();
  const name = useMoveName();
  return (
    <div>
      <p className="muted moves-help">{t('movesHelp')}</p>
      <div className="moves-scroll">
        <table className="moves-table" data-testid="move-table">
          <thead><tr>{(['mv_command', 'mv_name', 'mv_height', 'mv_damage', 'mv_startup', 'mv_block', 'mv_hit'] as const).map((k) => <th key={k} scope="col">{t(k)}</th>)}</tr></thead>
          <tbody>
            {movelist(who).map(({ cmd, hits }) => {
              const m = hits[hits.length - 1]!;
              const grab = m.h === 't';
              return (
                <tr key={cmd}>
                  <th scope="row" className="cmd">{notation(cmd)}</th>
                  <td>{name(m)}{tagsOf(m).map((k) => <span key={k} className={`tag ${k}`}>{t(k)}</span>)}{m.ki > 0 && <span className="tag tag_ki">{t('ki')} {m.ki}</span>}</td>
                  <td>{hits.map((h) => t(`h_${h.h}`)).join(', ')}</td>
                  <td className="num">{hits.map((h) => h.dmg).join(', ')}</td>
                  <td className="num">{hits[0]!.i}</td>
                  <td className={`num${!grab && !m.unblockable && isPunishable(m) ? ' is-bad' : m.blk > 0 ? ' is-good' : ''}`}>{grab || m.unblockable ? '—' : signed(m.blk)}</td>
                  <td className="num">{grab || m.on !== 'stun' ? '—' : signed(m.hit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
