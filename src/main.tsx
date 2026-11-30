import { render } from 'preact';
import '@fontsource/vt323';
import 'videotex-ui/styles.css';
import './app.css';
import { App } from './App';
import { createGame } from './game';
import { initialModeFromLocation } from './ui/mode';

const browserGame = createGame({
  mode: initialModeFromLocation(window.location.search),
});

render(<App game={browserGame} />, document.getElementById('app')!);
