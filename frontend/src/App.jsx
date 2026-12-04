import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { pageVariants } from './utils/animations';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Sites from './pages/Sites';
import SiteDetails from './pages/SiteDetails';
import Labour from './pages/Labour';
import SiteExpenses from './pages/SiteExpenses';
import SiteExpenseDetails from './pages/SiteExpenseDetails';
import DailyUpdates from './pages/DailyUpdates';
import BillingInvoices from './pages/BillingInvoices';
import CreateInvoice from './pages/CreateInvoice';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import MasterData from './pages/MasterData';
import Godown from './pages/Godown';
import Payments from './pages/Payments';
import { INITIAL_MATERIALS } from './constants/materialsData';
import Login from './pages/Login';
import { AuthProvider, useAuth } from './context/AuthContext';
import { navPermissions } from './context/navigation';
import { DropdownProvider } from './context/DropdownContext';

export default function App() {
  return <AuthProvider><AuthGate /></AuthProvider>;
}

function AuthGate() {
  const { user, checking, connectionError, refresh } = useAuth();
  if (checking) return <p className="grid min-h-screen place-content-center text-slate-600" role="status">Checking session...</p>;
  if (connectionError) return <div className="grid min-h-screen place-content-center gap-3">
    <p role="alert">{connectionError}</p><button onClick={() => refresh()} className="rounded-lg bg-emerald-700 p-2 text-white">Try again</button>
  </div>;
  if (!user) return <Login key="sign-in" />;
  if (user.mustChangePassword) return <Login key="temporary-password" changeRequired />;
  const accessKey = [user._id, user.role.key, user.role.scope, ...user.role.permissions, ...user.sites].join(':');
  return <Workspace key={accessKey} />;
}

function Workspace() {
  const { can } = useAuth();
  const [selectedNav, setActiveNav] = useState('Dashboard');
  const [changingPassword, setChangingPassword] = useState(false);
  const allowed = nav => nav === 'Settings' || Boolean(navPermissions[nav]?.some(can));
  const activeNav = allowed(selectedNav) ? selectedNav : Object.keys(navPermissions).find(allowed) || 'Settings';
  const [selectedSite, setSelectedSite] = useState(null);
  const [selectedSiteExpense, setSelectedSiteExpense] = useState(null);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);

  // Global shared materials catalog (syncs real-time between Master Data and Godown Stock)
  const [materials, setMaterials] = useState(INITIAL_MATERIALS);

  const handleNavChange = (nav) => {
    if (!allowed(nav)) return;
    setActiveNav(nav);
    if (nav !== 'Sites') {
      setSelectedSite(null);
    }
    if (nav !== 'Site Expenses') {
      setSelectedSiteExpense(null);
    }
    if (nav !== 'Billing & Invoices') {
      setIsCreatingInvoice(false);
    }
  };

  if (changingPassword) return <Login onCancel={() => setChangingPassword(false)} />;

  return (
    <DropdownProvider>
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans antialiased text-slate-800">
      {/* 1. Sidebar */}
      <Sidebar
        activeNav={activeNav}
        setActiveNav={handleNavChange}
        allowed={allowed}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[#f8fafc]">
        {/* Top Header */}
        <Header
          onChangePassword={() => setChangingPassword(true)}
          title={
            selectedSite
              ? selectedSite.name
              : selectedSiteExpense
              ? `${selectedSiteExpense.siteName} Expenses`
              : activeNav === 'Sites'
              ? 'Sites Management'
              : activeNav === 'Godown'
              ? 'Godown Management'
              : activeNav === 'Labour'
              ? 'Labour Management'
              : activeNav === 'Site Expenses'
              ? 'Site Expenses'
              : activeNav === 'Payments'
              ? 'Payments Management'
              : activeNav === 'Daily Updates'
              ? 'Daily Updates'
              : activeNav === 'Billing & Invoices'
              ? isCreatingInvoice
                ? 'Create Invoice'
                : 'Billing & Invoices'
              : activeNav === 'Completed Sites' || activeNav === 'Reports'
              ? 'Completed Sites'
              : activeNav === 'Master Data'
              ? 'Master Data'
              : activeNav === 'Settings'
              ? 'Settings'
              : activeNav
          }
          onBack={
            selectedSite
              ? () => setSelectedSite(null)
              : selectedSiteExpense
              ? () => setSelectedSiteExpense(null)
              : isCreatingInvoice
              ? () => setIsCreatingInvoice(false)
              : null
          }
        />

        {/* 3. Page Content */}
        <main className="flex-1 w-full flex flex-col">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={
                selectedSite
                  ? `site-details-${selectedSite._id || selectedSite.code || selectedSite.name}`
                  : selectedSiteExpense
                  ? `expense-details-${selectedSiteExpense.code || selectedSiteExpense.name}`
                  : isCreatingInvoice
                  ? 'create-invoice'
                  : activeNav
              }
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="w-full flex-1 flex flex-col"
            >
              {activeNav === 'Dashboard' && (
                <Dashboard
                  onNavigate={(nav, site) => {
                    if (!allowed(nav)) return;
                    handleNavChange(nav);
                    if (site) setSelectedSite(site);
                  }}
                />
              )}

              {activeNav === 'Sites' && !selectedSite && (
                <Sites onSelectSite={(site) => setSelectedSite(site)} />
              )}

              {activeNav === 'Sites' && selectedSite && (
                <SiteDetails
                  site={selectedSite}
                  onBack={() => setSelectedSite(null)}
                />
              )}

              {activeNav === 'Godown' && (
                <Godown materials={materials} setMaterials={setMaterials} />
              )}

              {activeNav === 'Labour' && <Labour />}

              {activeNav === 'Site Expenses' && !selectedSiteExpense && (
                <SiteExpenses
                  onSelectSiteExpense={(exp) =>
                    setSelectedSiteExpense({
                      _id: exp.siteId || (exp.site && exp.site._id) || (typeof exp.site === 'string' ? exp.site : null),
                      name: exp.siteName || exp.name,
                      code: exp.siteCode || exp.code,
                      location: exp.location || 'Chennai, TN',
                      client: exp.client || 'Client',
                      startDate: exp.startDate || 'Recent',
                      status: exp.status || 'Active',
                    })
                  }
                />
              )}

              {activeNav === 'Site Expenses' && selectedSiteExpense && (
                <SiteExpenseDetails
                  site={selectedSiteExpense}
                  onBack={() => setSelectedSiteExpense(null)}
                />
              )}

              {activeNav === 'Payments' && <Payments />}

              {activeNav === 'Daily Updates' && <DailyUpdates />}

              {activeNav === 'Billing & Invoices' && !isCreatingInvoice && (
                <BillingInvoices
                  onCreateInvoiceClick={() => setIsCreatingInvoice(true)}
                />
              )}

              {activeNav === 'Billing & Invoices' && isCreatingInvoice && (
                <CreateInvoice
                  onBack={() => setIsCreatingInvoice(false)}
                  onInvoiceCreated={() => setIsCreatingInvoice(false)}
                />
              )}

              {(activeNav === 'Completed Sites' || activeNav === 'Reports') && <Reports />}

              {activeNav === 'Master Data' && (
                <MasterData materials={materials} setMaterials={setMaterials} />
              )}

              {activeNav === 'Settings' && <Settings />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
    </DropdownProvider>
  );
}
