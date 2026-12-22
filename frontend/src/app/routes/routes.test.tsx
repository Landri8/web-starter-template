// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import axe from 'axe-core';
import { operations } from '@starter/contracts/health';
import { AppProviders } from '#app/providers/app-providers.tsx';
import { createRoutes } from './routes.tsx';
import { requireAccess } from './access.ts';

function openPage(path = '/', config: RouteObject[] = createRoutes()) {
  const router = createMemoryRouter(config, { initialEntries: [path] });
  return render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('labels invalid fields, focuses the first and validates the form locally', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  openPage();
  const submit = await screen.findByRole('button', { name: 'Validate form' });
  await user.click(submit);
  const error = await screen.findByText('Enter some text.');
  const text = screen.getByRole('textbox', { name: 'Text input' });
  await waitFor(() => expect(document.activeElement).toBe(text));
  expect(text.getAttribute('aria-invalid')).toBe('true');
  expect(text.getAttribute('aria-describedby')).toBe(error.id);
  await user.type(text, 'sample');
  await user.tab();
  const password = screen.getByLabelText('Password');
  expect(document.activeElement).toBe(password);
  await user.keyboard('demo');
  await user.click(screen.getByRole('button', { name: 'Show password' }));
  expect(password.getAttribute('type')).toBe('text');
  await user.click(submit);
  await screen.findByText('All fields are valid. Nothing was sent.');
  expect(send).not.toHaveBeenCalled();
});

it('paginates the table, resets examples and exposes accessible controls', async () => {
  const user = userEvent.setup();
  const { container } = openPage();
  const next = await screen.findByRole('button', { name: 'Next page' });
  await user.click(next);
  expect(screen.getByText('Page 2 of 2')).toBeTruthy();
  expect(next.hasAttribute('disabled')).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Reset examples' }));
  expect(screen.getByText('Page 1 of 2')).toBeTruthy();
  // jsdom has no painted pixels for axe's contrast check.
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual(
    [],
  );
});

it('offers a return path from unknown URLs and moves focus on navigation', async () => {
  const user = userEvent.setup();
  openPage('/missing');
  await screen.findByRole('heading', { name: 'Page not found' });
  await user.click(screen.getByRole('link', { name: 'Back home' }));
  const title = await screen.findByRole('heading', { name: 'Component library' });
  await waitFor(() => expect(document.activeElement).toBe(title));
});

it('reads both probes through their contracts and refetches individually', async () => {
  const send = vi.fn((url: string) =>
    Promise.resolve(Response.json({ status: url === operations.health.path ? 'ok' : 'ready' })),
  );
  vi.stubGlobal('fetch', send);
  const user = userEvent.setup();
  openPage('/status');
  await screen.findByText('Online');
  await screen.findByText('Ready');
  expect(send.mock.calls.map(([url]) => url).sort()).toEqual([
    operations.health.path,
    operations.readiness.path,
  ]);
  const [refresh] = screen.getAllByRole('button', { name: 'Check again' });
  if (!refresh) throw new Error('Missing refresh action');
  await user.click(refresh);
  await screen.findByText('Online');
  expect(send).toHaveBeenCalledTimes(3);
  expect(document.activeElement).toBe(refresh);
});

it('denies a guarded route by default and accepts explicit authorization', async () => {
  const [root] = createRoutes();
  if (!root || root.index) throw new Error('Expected a layout route');
  openPage('/locked', [
    {
      ...root,
      children: [
        { path: 'locked', loader: requireAccess(), Component: () => <p>Protected content</p> },
      ],
    },
  ]);
  await screen.findByRole('heading', { name: 'Access denied' });
  expect(screen.queryByText('Protected content')).toBeNull();
  const request = new Request('https://example.org/locked');
  const grant = vi.fn().mockResolvedValue(true);
  await expect(requireAccess(grant)({ request })).resolves.toBeNull();
  expect(grant).toHaveBeenCalledWith(request.signal);
});
