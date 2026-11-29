import { render } from 'preact';
import '@fontsource/vt323';
import 'videotex-ui/styles.css';
import { App } from './App';

render(<App />, document.getElementById('app')!);
