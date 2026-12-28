import { Title } from '@solidjs/meta';
import { Loading } from 'solid-js';
import { Router } from './router';
import { IconSprite } from './components/ClaimCard/icons';
import SectionSprite from './components/SectionSprite';
import Logo from './components/Logo';
import './styles/fonts.css';
import './App.css';

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <Title>Hie</Title>
          <IconSprite />
          <SectionSprite />
          <nav class="site-nav">
            <Logo />
            <a class="nav-login" href="/login">Log in</a>
          </nav>
          <Loading fallback={<main>Loading…</main>}>{props.children}</Loading>
        </>
      )}
    </Router>
  );
}
