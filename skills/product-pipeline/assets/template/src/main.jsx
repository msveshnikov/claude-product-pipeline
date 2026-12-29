import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { load } from './api.js';
import './tokens.css';
import './styles.css';
import { startTracking } from './track.js';

createRoot(document.getElementById('root')).render(
    <BrowserRouter>
        <App />
    </BrowserRouter>
);
load().then(({ gaId }) => startTracking(gaId));
