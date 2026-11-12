import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProjectProvider, useProject } from './context/ProjectContext';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { AddProjectModal } from './components/common/AddProjectModal';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectWorkspacePage } from './pages/ProjectWorkspacePage';
import { EstimatesPage } from './pages/EstimatesPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { InventoryPage } from './pages/InventoryPage';
import { LabourPage } from './pages/LabourPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { SiteReportsPage } from './pages/SiteReportsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { UsersSettingsPage } from './pages/UsersSettingsPage';
import { Project } from './types';

const MainLayout: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isAddProjectModalOpen, setIsAddProjectModalOpen] = useState(false);
  const { selectProject } = useProject();

  const handleOpenProjectWorkspace = (proj: Project) => {
    selectProject(proj.id);
    setCurrentTab('workspace');
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardPage onNavigateTab={setCurrentTab} />;
      case 'projects':
        return (
          <ProjectsPage
            onOpenAddProject={() => setIsAddProjectModalOpen(true)}
            onOpenProjectWorkspace={handleOpenProjectWorkspace}
          />
        );
      case 'workspace':
        return (
          <ProjectWorkspacePage
            onBackToProjects={() => setCurrentTab('projects')}
            onNavigateTab={setCurrentTab}
          />
        );
      case 'estimates':
        return <EstimatesPage />;
      case 'materials':
        return <MaterialsPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'labour':
        return <LabourPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'purchases':
        return <PurchasesPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'documents':
        return <DocumentsPage />;
      case 'site_reports':
        return <SiteReportsPage />;
      case 'ai':
        return <AIAssistantPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <UsersSettingsPage />;
      default:
        return <DashboardPage onNavigateTab={setCurrentTab} />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenAddProject={() => setIsAddProjectModalOpen(true)}
      />

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar onOpenAddProject={() => setIsAddProjectModalOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>

      {/* Functional Add Project Modal */}
      <AddProjectModal
        isOpen={isAddProjectModalOpen}
        onClose={() => setIsAddProjectModalOpen(false)}
      />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <ProjectProvider>
        <MainLayout />
      </ProjectProvider>
    </AuthProvider>
  );
}

export default App;
