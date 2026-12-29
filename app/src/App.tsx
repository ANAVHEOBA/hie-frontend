import { Title } from '@solidjs/meta';
import { Loading } from 'solid-js';
import { Router } from './router';
import TabBar from './components/TabBar';
import './App.css';

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <Title>Hie</Title>
          <div class="app-shell">
            <Loading fallback={<main class="home" />}>{props.children}</Loading>
          </div>
          {/* Mobile footer navigation; hidden on desktop. */}
          <TabBar />
        </>
      )}
    </Router>
  );
}
