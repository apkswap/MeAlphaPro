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
      <div className="rounded-[2rem] border border-white/10 bg-card/70 p-2 shadow-2xl shadow-primary/20">
        <img src="/mealpha-brand.webp" alt="MeAlpha Pro" className="h-24 w-24 rounded-[1.65rem] object-contain" />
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
