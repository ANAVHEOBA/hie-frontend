import { Title } from '@solidjs/meta';
import { Loading } from 'solid-js';
import { Router } from './router';
import TabBar from './components/TabBar';
import SecurityGate from './components/SecurityGate';
import ResumeJoin from './components/split/ResumeJoin';
import { recoverFromDeploys } from './lib/update';
import './App.css';
import './motion.css';
import './chrome.css';

recoverFromDeploys();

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
          {/* Security wall: PIN then device passkey, before the app opens. */}
          <SecurityGate />
          <ResumeJoin />
        </>
      )}
    </Router>
  );
}
