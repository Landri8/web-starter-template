import { useEffect, useState, useRef, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigation, useLocation } from 'react-router';
import { Activity, Layers, LayoutGrid, Moon, Sun } from 'lucide-react';
import { readPublicConfig } from '#shared/config/env.ts';
import { Button } from '#shared/ui/button.tsx';
import { Loading } from '#shared/ui/feedback.tsx';
import styles from './layout.module.css';

export function AppLayout() {
  const [dark, setDark] = useState(false);
  const navigation = useNavigation();
  const { name } = readPublicConfig(import.meta.env);
  return (
    <div className={styles.shell} data-theme={dark ? 'dark' : 'light'}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <div className={styles.name}>
            <span>
              <Layers size={21} />
            </span>
            {name}
          </div>
          <nav aria-label="Main">
            <NavLink to="/" end>
              <LayoutGrid size={16} />
              Components
            </NavLink>
            <NavLink to="/status">
              <Activity size={17} />
              API status
            </NavLink>
          </nav>
          <Button
            variant="quiet"
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </Button>
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        {navigation.state !== 'idle' ? <Loading label="Loading page…" /> : <Outlet />}
      </main>
    </div>
  );
}

export function Page({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title + ' · ' + readPublicConfig(import.meta.env).name;
    heading.current?.focus({ preventScroll: true });
  }, [title, pathname]);
  return (
    <>
      <div className={styles.intro}>
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </>
  );
}
