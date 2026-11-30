import { BrowserRouter, Routes, Route } from 'react-router-dom';
import DropboxOAuthHandler from './components/DropboxOAuthHandler';
import { Toaster } from '@project/components/ui/sonner';
import { StoreProvider, useStore } from './lib/store';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Goals from './pages/Goals';
import Tasks from './pages/Tasks';
import Habits from './pages/Habits';
import Focus from './pages/Focus';
import Transactions from './pages/Transactions';
import Wealth from './pages/Wealth';
import Insights from './pages/Insights';
import SettingsPage from './pages/Settings';
import Workspace from './pages/Workspace';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <img
          src="/mealpha-brand.svg"
          alt="MeAlpha Pro"
          data-testid="brand-logo"
          className="h-36 w-36 rounded-[32px] bg-[#071426] p-4 object-contain shadow-[0_16px_38px_rgba(7,20,38,.3)]"
        />
        <div className="text-center">
          <div className="text-2xl font-black tracking-tight text-foreground">MeAlpha <span className="text-amber-400">Pro</span></div>
          <div className="mt-1 text-[10px] font-semibold tracking-[.28em] text-muted-foreground">PLAN · ACHIEVE · GROW</div>
        </div>
      </div>
    </div>
  );
}
function Shell() {
  const { data } = useStore();
  if (!data) return <Splash />;
  return <BrowserRouter basename={window.location.pathname.startsWith("/MeAlphaPro/preview") ? "/MeAlphaPro/preview" : undefined}><Routes><Route element={<Layout />}>
    <Route path="/" element={<Dashboard />} /><Route path="/goals" element={<Goals />} />
    <Route path="/tasks" element={<Tasks />} /><Route path="/habits" element={<Habits />} />
    <Route path="/focus" element={<Focus />} /><Route path="/transactions" element={<Transactions />} />
    <Route path="/wealth" element={<Wealth />} /><Route path="/insights" element={<Insights />} />
    <Route path="/settings" element={<SettingsPage />} /><Route path="/workspace" element={<Workspace />} /><Route path="*" element={<Dashboard />} />
  </Route></Routes></BrowserRouter>;
}
export default function App() {
  return <StoreProvider><DropboxOAuthHandler /><Shell /><Toaster /></StoreProvider>;
}
