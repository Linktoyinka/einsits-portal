import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-800.css';
import './styles/app.css';
import { makeStore } from './app/store';
import { api, probablySignedIn } from './app/api';
import { makeRouter } from './app/router';

const store = makeStore();

// Returning visitors: fetch the session and the shared lists in parallel instead of one after another.
if (probablySignedIn() && !location.pathname.startsWith('/sign-in')) {
  store.dispatch(api.endpoints.getSession.initiate());
  store.dispatch(api.endpoints.getPeople.initiate());
  store.dispatch(api.endpoints.getCompanies.initiate());
  if (location.pathname === '/' || location.pathname.startsWith('/tickets')) store.dispatch(api.endpoints.getTickets.initiate());
}
const router = makeRouter();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>,
);
