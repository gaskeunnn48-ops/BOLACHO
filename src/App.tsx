import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Clock3, FileText, Megaphone } from 'lucide-react';
import { BriefingSection } from './components/BriefingSection';
import { CustomMenuSection } from './components/CustomMenuSection';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { Header } from './components/Header';
import { IssuesSection } from './components/IssuesSection';
import { KpiCards, type DashboardTab } from './components/KpiCards';
import { LoadingTransition } from './components/LoadingTransition';
import { LoginGateway } from './components/LoginGateway';
import { OvertimeSection } from './components/OvertimeSection';
import { PansolSection } from './components/PansolSection';
import { PortalGateway } from './components/PortalGateway';
import { BriefingPreviewModal } from './components/modals/BriefingPreviewModal';
import { ConfigModal } from './components/modals/ConfigModal';
import {
  CustomFilePreviewModal,
  type CustomFilePreviewTarget,
} from './components/modals/CustomFilePreviewModal';
import { CustomMenuManagerModal } from './components/modals/CustomMenuManagerModal';
import { DeleteConfirmModal } from './components/modals/DeleteConfirmModal';
import { EditRecordModal } from './components/modals/EditRecordModal';
import { GithubPushModal } from './components/modals/GithubPushModal';
import { InputDataModal, type InputTab } from './components/modals/InputDataModal';
import { PansolPreviewModal } from './components/modals/PansolPreviewModal';
import { ToastContainer } from './components/modals/ToastContainer';
import { UserManagementModal } from './components/modals/UserManagementModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardProvider, useDashboard } from './context/DashboardContext';
import { ToastProvider } from './context/ToastContext';
import {
  ROLE_LABELS,
  type BriefingRecord,
  type DeleteTarget,
  type EditTarget,
  type PansolRecord,
} from './types/dashboard';
import { filterDatasetByPeriod } from './utils/analytics';
import { getCustomMenuIcon, getCustomMenuIdFromTab, isCustomTab } from './utils/customMenus';
import { UNIT_META } from './utils/units';

function DashboardShell() {
  const { session, isAdmin, logout, canAccessMenu } = useAuth();
  const {
    activeUnit,
    setActiveUnit,
    dataset,
    customMenus,
    config,
    syncStatus,
    customLogo,
    selectedPeriod,
    selectedDate,
    updateRecord,
    deleteRecord,
  } = useDashboard();

  const [authStep, setAuthStep] = useState<'portal' | 'login'>('portal');
  const [activeTab, setActiveTab] = useState<DashboardTab>('briefing');
  const [tabDirection, setTabDirection] = useState<'right' | 'left'>('right');
  const [inputModalOpen, setInputModalOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [menuManagerOpen, setMenuManagerOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [previewBriefing, setPreviewBriefing] =
    useState<BriefingRecord | null>(null);
  const [previewPansol, setPreviewPansol] =
    useState<PansolRecord | null>(null);
  const [previewCustomFile, setPreviewCustomFile] =
    useState<CustomFilePreviewTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [splashPhase, setSplashPhase] = useState<'hidden' | 'loading' | 'fading'>(() =>
    session ? 'loading' : 'hidden'
  );
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const prevSessionTokenRef = useRef<string | null>(null);

  const [logoutPhase, setLogoutPhase] = useState<
    'hidden' | 'exiting' | 'done' | 'fading'
  >('hidden');
  const [logoutSnapshot, setLogoutSnapshot] = useState<{
    username: string;
    roleLabel: string;
  } | null>(null);
  const logoutTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      logoutTimersRef.current.forEach((id) => window.clearTimeout(id));
      logoutTimersRef.current = [];
    };
  }, []);

  const handleRequestLogout = useCallback(() => {
    if (!session || logoutPhase !== 'hidden') return;
    logoutTimersRef.current.forEach((id) => window.clearTimeout(id));
    logoutTimersRef.current = [];

    setLogoutSnapshot({
      username: session.username,
      roleLabel: ROLE_LABELS[session.role],
    });
    setInputModalOpen(false);
    setConfigModalOpen(false);
    setUsersModalOpen(false);
    setMenuManagerOpen(false);
    setGithubModalOpen(false);
    setLogoutPhase('exiting');

    const t1 = window.setTimeout(() => {
      setAuthStep('login');
      void logout(config);
    }, 260);

    const t2 = window.setTimeout(() => {
      setLogoutPhase('done');
    }, 650);

    const t3 = window.setTimeout(() => {
      setLogoutPhase('fading');
    }, 950);

    const t4 = window.setTimeout(() => {
      setLogoutPhase('hidden');
      setLogoutSnapshot(null);
    }, 1280);

    logoutTimersRef.current = [t1, t2, t3, t4];
  }, [session, logoutPhase, logout, config]);

  useEffect(() => {
    if (!session) {
      prevSessionTokenRef.current = null;
      setSplashPhase('hidden');
      setMinSplashElapsed(false);
      return;
    }

    if (prevSessionTokenRef.current !== session.token) {
      prevSessionTokenRef.current = session.token;
      setSplashPhase('loading');
      setMinSplashElapsed(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session || splashPhase !== 'loading') return;

    const minTimer = window.setTimeout(() => {
      setMinSplashElapsed(true);
    }, 950);

    const failsafeTimer = window.setTimeout(() => {
      setSplashPhase('fading');
    }, 8000);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, [session, splashPhase]);

  const initialDataReady =
    config.dataMode === 'demo' ||
    syncStatus === 'synced' ||
    syncStatus === 'error';

  useEffect(() => {
    if (splashPhase === 'loading' && minSplashElapsed && initialDataReady) {
      setSplashPhase('fading');
    }
  }, [splashPhase, minSplashElapsed, initialDataReady]);

  useEffect(() => {
    if (splashPhase !== 'fading') return;
    const hideTimer = window.setTimeout(() => {
      setSplashPhase('hidden');
    }, 340);
    return () => window.clearTimeout(hideTimer);
  }, [splashPhase]);

  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillRect, setPillRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const tabOrderMap = useMemo(() => {
    const order: Record<string, number> = {
      briefing: 0,
      overtime: 1,
      issue: 2,
      pansol: 3,
    };
    customMenus.forEach((m, idx) => {
      order[`custom:${m.id}`] = 4 + idx;
    });
    return order;
  }, [customMenus]);

  const handleSelectTab = useCallback(
    (nextTab: DashboardTab) => {
      if (nextTab === activeTab) return;
      setTabDirection(
        (tabOrderMap[nextTab] ?? 0) >= (tabOrderMap[activeTab] ?? 0)
          ? 'right'
          : 'left'
      );
      setActiveTab(nextTab);
    },
    [activeTab, tabOrderMap]
  );

  useEffect(() => {
    if (!isCustomTab(activeTab)) return;
    const activeId = getCustomMenuIdFromTab(activeTab);
    if (!customMenus.some((m) => m.id === activeId)) {
      setActiveTab('briefing');
    }
  }, [activeTab, customMenus]);

  const scopedCounts = useMemo(() => {
    const byPeriod = filterDatasetByPeriod(dataset, selectedPeriod);
    const customCounts: Record<string, number> = {};
    customMenus.forEach((m) => {
      const list = (byPeriod.customRecords || {})[m.id] || [];
      customCounts[m.id] = selectedDate
        ? list.filter((r) => r.isoDate === selectedDate).length
        : list.length;
    });

    if (!selectedDate) {
      return {
        briefing: byPeriod.briefing.length,
        overtime: byPeriod.overtime.length,
        issue: byPeriod.issues.length,
        pansol: (byPeriod.pansol || []).length,
        custom: customCounts,
      };
    }
    return {
      briefing: byPeriod.briefing.filter((r) => r.isoDate === selectedDate).length,
      overtime: byPeriod.overtime.filter((r) => r.isoDate === selectedDate).length,
      issue: byPeriod.issues.filter((r) => r.isoDate === selectedDate).length,
      pansol: (byPeriod.pansol || []).filter((r) => r.isoDate === selectedDate).length,
      custom: customCounts,
    };
  }, [dataset, customMenus, selectedPeriod, selectedDate]);

  const allTabs: Array<{
    id: DashboardTab;
    label: string;
    count: number;
    Icon: typeof Megaphone;
  }> = useMemo(
    () => [
      { id: 'briefing', label: 'Briefing', count: scopedCounts.briefing, Icon: Megaphone },
      { id: 'overtime', label: 'Overtime', count: scopedCounts.overtime, Icon: Clock3 },
      {
        id: 'issue',
        label: 'Log Gangguan Aplikasi',
        count: scopedCounts.issue,
        Icon: AlertTriangle,
      },
      {
        id: 'pansol',
        label: 'Pansol',
        count: scopedCounts.pansol,
        Icon: FileText,
      },
      ...customMenus.map((m) => ({
        id: `custom:${m.id}` as DashboardTab,
        label: m.name,
        count: scopedCounts.custom[m.id] ?? 0,
        Icon: getCustomMenuIcon(m.icon),
      })),
    ],
    [customMenus, scopedCounts]
  );

  const tabs = useMemo(
    () => allTabs.filter((t) => canAccessMenu(t.id)),
    [allTabs, canAccessMenu]
  );

  useEffect(() => {
    if (tabs.length === 0) return;
    if (!canAccessMenu(activeTab) || !tabs.some((t) => t.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [activeTab, canAccessMenu, tabs]);

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const btn = tabRefs.current[activeTab];
      if (!btn) {
        setPillRect(null);
        return;
      }
      setPillRect({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
      });
    };

    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeTab, tabs, session, splashPhase]);

  const activeCustomMenu = useMemo(() => {
    if (!isCustomTab(activeTab)) return null;
    const id = getCustomMenuIdFromTab(activeTab);
    return customMenus.find((m) => m.id === id) ?? null;
  }, [activeTab, customMenus]);

  const initialModalTab: InputTab = activeTab;

  const activePreviewPansol = useMemo(() => {
    if (!previewPansol) return null;
    return (
      (dataset.pansol || []).find((p) => p.id === previewPansol.id) ??
      previewPansol
    );
  }, [dataset.pansol, previewPansol]);

  const replacementPansol = useMemo(() => {
    if (!activePreviewPansol?.replacedById) return null;
    return (
      (dataset.pansol || []).find(
        (p) => p.id === activePreviewPansol.replacedById
      ) ?? null
    );
  }, [dataset.pansol, activePreviewPansol]);

  const splashStatusText =
    splashPhase === 'fading' || initialDataReady
      ? 'Dashboard siap ditampilkan...'
      : 'Memuat data Briefing, Overtime & Log Aplikasi...';

  const logoutStatusText =
    logoutPhase === 'exiting'
      ? 'Menutup sesi dashboard dengan aman...'
      : 'Mengalihkan ke halaman login...';

  const showLogoutOverlay =
    logoutPhase !== 'hidden' && logoutSnapshot !== null;
  const showLoginOverlay = Boolean(session) && !showLogoutOverlay;

  return (
    <>
      {!session ? (
        <div className={logoutPhase === 'fading' ? 'bola-login-enter' : ''}>
          {authStep === 'portal' ? (
            <PortalGateway
              customLogo={customLogo}
              onSelectUnit={(unit) => {
                setActiveUnit(unit);
                setAuthStep('login');
              }}
            />
          ) : (
            <LoginGateway onBackToPortal={() => setAuthStep('portal')} />
          )}
        </div>
      ) : (
        <div
          className={`min-h-screen flex flex-col ${
            logoutPhase === 'exiting'
              ? 'bola-dashboard-exit pointer-events-none'
              : splashPhase === 'fading'
              ? 'bola-dashboard-enter'
              : ''
          }`}
        >
          <Header
            onOpenInputModal={() => setInputModalOpen(true)}
            onOpenConfigModal={() => setConfigModalOpen(true)}
            onOpenUsersModal={() => setUsersModalOpen(true)}
            onOpenMenuManagerModal={() => setMenuManagerOpen(true)}
            onOpenGithubModal={() => setGithubModalOpen(true)}
            onSelectTab={handleSelectTab}
            onRequestLogout={handleRequestLogout}
          />

          <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-7 space-y-3.5">
            <ExecutiveSummary />
            <KpiCards activeTab={activeTab} onSelectTab={handleSelectTab} />

            {/* Prominent BOLA Boxed Segmented Menu Bar with Sliding Active Pill */}
            <nav aria-label="Navigasi bagian dashboard" className="no-print pt-0.5">
              <div
                ref={tabBarRef}
                className="relative inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#D5E1F2] shadow-sm"
              >
                {pillRect && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-xl bg-gradient-to-r from-[#102B63] via-[#1D4ED8] to-[#2563EB] shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      left: `${pillRect.left}px`,
                      top: `${pillRect.top}px`,
                      width: `${pillRect.width}px`,
                      height: `${pillRect.height}px`,
                    }}
                  />
                )}

                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[tab.id] = el;
                      }}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      className={`relative z-10 px-3.5 py-1.5 rounded-xl inline-flex items-center gap-2 text-xs transition-colors duration-200 ${
                        isActive
                          ? 'text-white font-bold'
                          : 'bg-[#F4F8FF]/80 hover:bg-[#E0ECFF] text-[#1E3A6D] border border-[#D5E1F2] hover:border-[#60A5FA] font-semibold'
                      }`}
                    >
                      <TabIcon
                        className={`w-3.5 h-3.5 transition-colors duration-200 ${
                          isActive ? 'text-white' : 'text-[#2563EB]'
                        }`}
                      />
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold transition-colors duration-200 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#DCE9FE] text-[#1D4ED8]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Smooth directional transition container */}
            <div
              key={activeTab}
              className={
                tabDirection === 'right'
                  ? 'bola-tab-enter-right'
                  : 'bola-tab-enter-left'
              }
            >
              {activeTab === 'briefing' && canAccessMenu('briefing') && (
                <BriefingSection
                  onPreviewBriefing={setPreviewBriefing}
                  onEditBriefing={(record) =>
                    setEditTarget({ tipe: 'briefing', record })
                  }
                  onDeleteBriefing={(record) =>
                    setDeleteTarget({ tipe: 'briefing', record })
                  }
                />
              )}
              {activeTab === 'overtime' && canAccessMenu('overtime') && (
                <OvertimeSection
                  onEditRow={(record) =>
                    setEditTarget({ tipe: 'overtime', record })
                  }
                  onRequestDeleteRow={(record) =>
                    setDeleteTarget({ tipe: 'overtime', record })
                  }
                />
              )}
              {activeTab === 'issue' && canAccessMenu('issue') && (
                <IssuesSection
                  onEditIssue={(record) =>
                    setEditTarget({ tipe: 'issue', record })
                  }
                  onDeleteIssue={(record) =>
                    setDeleteTarget({ tipe: 'issue', record })
                  }
                />
              )}
              {activeTab === 'pansol' && canAccessMenu('pansol') && (
                <PansolSection
                  onPreviewPansol={setPreviewPansol}
                  onEditPansol={(record) =>
                    setEditTarget({ tipe: 'pansol', record })
                  }
                  onDeletePansol={(record) =>
                    setDeleteTarget({ tipe: 'pansol', record })
                  }
                />
              )}
              {activeCustomMenu && canAccessMenu(`custom:${activeCustomMenu.id}`) && (
                <CustomMenuSection
                  menu={activeCustomMenu}
                  onPreviewFile={setPreviewCustomFile}
                  onEditRecord={(menu, record) =>
                    setEditTarget({ tipe: 'custom', menu, record })
                  }
                  onDeleteRecord={(menu, record) =>
                    setDeleteTarget({ tipe: 'custom', menu, record })
                  }
                />
              )}
            </div>
          </main>

          <footer className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-3.5 text-center text-[10.5px] text-slate-400">
            BOLA — {UNIT_META[activeUnit].subtitle}
          </footer>
        </div>
      )}

      <InputDataModal
        open={inputModalOpen}
        initialTab={initialModalTab}
        onClose={() => setInputModalOpen(false)}
      />
      <ConfigModal
        open={configModalOpen && isAdmin}
        onClose={() => setConfigModalOpen(false)}
      />
      <BriefingPreviewModal
        record={previewBriefing}
        onClose={() => setPreviewBriefing(null)}
      />
      <PansolPreviewModal
        record={activePreviewPansol}
        replacementRecord={replacementPansol}
        onSwitchRecord={setPreviewPansol}
        onClose={() => setPreviewPansol(null)}
      />
      <EditRecordModal
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSubmit={updateRecord}
      />
      <DeleteConfirmModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteRecord}
      />
      <UserManagementModal
        open={usersModalOpen}
        onClose={() => setUsersModalOpen(false)}
      />
      <CustomMenuManagerModal
        open={menuManagerOpen && isAdmin}
        onClose={() => setMenuManagerOpen(false)}
        onSelectCreatedTab={(menuId) => {
          setMenuManagerOpen(false);
          handleSelectTab(`custom:${menuId}`);
        }}
      />
      <CustomFilePreviewModal
        target={previewCustomFile}
        onClose={() => setPreviewCustomFile(null)}
      />
      <GithubPushModal
        open={githubModalOpen && isAdmin}
        onClose={() => setGithubModalOpen(false)}
      />
      {showLoginOverlay && session && (
        <LoadingTransition
          variant="login"
          visible={splashPhase !== 'hidden'}
          fading={splashPhase === 'fading'}
          username={session.username}
          roleLabel={ROLE_LABELS[session.role]}
          statusText={splashStatusText}
          progressDone={initialDataReady}
          customLogo={customLogo}
          subtitle={UNIT_META[activeUnit].subtitle}
        />
      )}
      {showLogoutOverlay && logoutSnapshot && (
        <LoadingTransition
          variant="logout"
          visible={showLogoutOverlay}
          fading={logoutPhase === 'fading'}
          username={logoutSnapshot.username}
          roleLabel={logoutSnapshot.roleLabel}
          statusText={logoutStatusText}
          progressDone={logoutPhase === 'done' || logoutPhase === 'fading'}
          customLogo={customLogo}
          subtitle={UNIT_META[activeUnit].subtitle}
        />
      )}
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DashboardProvider>
          <DashboardShell />
        </DashboardProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
