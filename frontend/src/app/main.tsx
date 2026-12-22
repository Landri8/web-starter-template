import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AppProviders } from './providers/app-providers.tsx';
import { createRoutes } from './routes/routes.tsx';
import '@fontsource-variable/inter';
import './main.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
const router = createBrowserRouter(createRoutes());
createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
