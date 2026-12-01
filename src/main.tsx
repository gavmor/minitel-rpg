import { render } from 'preact';
import '@fontsource/vt323';
import 'videotex-ui/styles.css';
import './app.css';
import { App } from './App';
import { createGame } from './game';
import { gameOptionsFromLocation } from './ui/seed';

const browserGame = createGame(gameOptionsFromLocation(window.location.search));

render(<App game={browserGame} />, document.getElementById('app')!);
