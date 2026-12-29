import { IonButton, IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/react';
import { checkmarkCircle, lockClosed, play } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { CharacterPicker } from '../../../components/CharacterPicker';
import { ROSTER, STAGE_ART } from '../../../game/roster';
import { useT } from '../../../i18n/useT';
import { CHAPTERS, HEROES, STORY, type HeroId } from '../../../story';
import { choose, story } from '../../../story/progress';
import { warmVoices } from '../../../story/voice';
import { settings } from '../../../utils/settings';
import { useStore } from '../../../utils/store';

export function StoryView() {
  const t = useT();
  const router = useIonRouter();
  const { lang } = useStore(settings);
  const { done, who: last } = useStore(story);
  const [who, setWho] = useState<HeroId>(last);
  // So the first line already has its voice.
  useEffect(warmVoices, []);
  const chapters = CHAPTERS[who];
  const won = done[who];
  const complete = won >= chapters.length;
  const other = HEROES.find((c) => c !== who && done[c] < CHAPTERS[c].length);
  const go = (chapter: number) => { choose(who, chapter); router.push('/story/play'); };
  return (
    <IonPage>
      <IonContent className="arena">
        <div className="screen story">
          <header><h1>{t('story')}</h1><p className="muted">{t('storyIntro')}</p></header>
          <CharacterPicker label={t('chooseCharacter')} value={who} among={HEROES} onChange={setWho} />
          {complete && <p className="story-done" role="status" data-testid="story-done">{t('storyDone')}{other && `. ${t('storyOther')} ${ROSTER[other].short}`}</p>}
          <IonButton expand="block" size="large" onClick={() => go(complete ? 0 : won)} data-testid="story-play"><IonIcon slot="start" icon={play} aria-hidden="true" />{t(complete ? 'storyAgain' : won === 0 ? 'storyStart' : 'storyContinue')}</IonButton>
          <ol className="chapters">
            {chapters.map((c, i) => {
              const locked = i > won;
              return (
                <li key={i}>
                  <button type="button" className="chapter" disabled={locked} onClick={() => go(i)} data-testid={`chapter-${i + 1}`}>
                    <img src={STAGE_ART[c.stage]} alt="" />
                    <span><small>{t('chapter')} {i + 1}</small>{locked ? t('chapterLocked') : STORY[lang][who][i]!.title}</span>
                    {(locked || i < won) && <IonIcon icon={locked ? lockClosed : checkmarkCircle} color={locked ? undefined : 'success'} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ol>
          <IonButton fill="outline" onClick={() => router.push('/', 'back', 'replace')}>{t('back')}</IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
}
