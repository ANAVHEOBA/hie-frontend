import { Title } from '@solidjs/meta';
import HomeHeader from '../components/home/HomeHeader';
import BalanceCard from '../components/home/BalanceCard';
import QuickActions from '../components/home/QuickActions';
import SetupNudge from '../components/home/SetupNudge';
import PasskeyNudge from '../components/home/PasskeyNudge';
import KycSheet from '../components/kyc/KycSheet';
import AssetsSection from '../components/home/AssetsSection';
import InvestWidget from '../components/home/InvestWidget';
import ActivitySection from '../components/home/ActivitySection';
import './home.css';

// Hie home — structure and metrics extracted 1:1 from OPay 8.6.0's decoded
// Android resources; each section is its own component under
// src/components/home/.

export default function Home() {
  return (
    <main class="home">
      <Title>Hie</Title>
      <HomeHeader />
      {/* Wrappers are display:contents on mobile (layout unchanged); on
          desktop they form the terminal grid: fluid main + right sidebar. */}
      <div class="home__body">
        <div class="home__main">
          <BalanceCard />
          <QuickActions />
          <SetupNudge />
          <PasskeyNudge />
          <InvestWidget />
        </div>
        <aside class="home__side">
          <AssetsSection limit={3} />
          <ActivitySection />
        </aside>
      </div>
      <KycSheet />
    </main>
  );
}
