import { healthPath } from '@starter/contracts/health';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { readPublicConfig } from '#shared/config/env.ts';
import './main.css';

const config = readPublicConfig(import.meta.env);
document.title = config.name;
const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');

createRoot(root).render(
  <StrictMode>
    <main>
      <span>{config.mode}</span>
      <h1>{config.name}</h1>
      <a href={healthPath}>
        Check API health <span aria-hidden="true">→</span>
      </a>
    </main>
  </StrictMode>,
);
