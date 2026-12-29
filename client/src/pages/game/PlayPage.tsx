import './Play/Play.css';
import type { PlayMode } from './Play/PlayLogic';
import { PlayView } from './Play/PlayView';

export default function PlayPage({ mode }: { mode: PlayMode }) { return <PlayView mode={mode} />; }
