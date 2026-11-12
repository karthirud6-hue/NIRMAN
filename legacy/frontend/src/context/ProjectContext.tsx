import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Project } from '../types';
import { api } from '../api';
import { useAuth } from './AuthContext';

interface ProjectContextType {
  projects: Project[];
  selectedProject: Project | null;
  selectedProjectId: number | null;
  isPortfolioMode: boolean;
  isLoading: boolean;
  selectProject: (id: number | null) => void;
  refreshProjects: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const refreshProjects = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await api.getProjects();
      setProjects(data);
      // If a project was selected, update its record
      if (selectedProjectId) {
        const found = data.find(p => p.id === selectedProjectId);
        if (!found && data.length > 0) {
          setSelectedProjectId(data[0].id);
        }
      } else if (data.length > 0 && selectedProjectId === null) {
        // Default to first project (e.g. Building A)
        setSelectedProjectId(data[0].id);
      }
    } catch (e) {
      console.error("Failed to load projects", e);
    } finally {
      setIsLoading(false);
    }
  }, [user, selectedProjectId]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  const selectProject = (id: number | null) => {
    setSelectedProjectId(id);
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId) || null;
  const isPortfolioMode = selectedProjectId === null;

  return (
    <ProjectContext.Provider value={{
      projects,
      selectedProject,
      selectedProjectId,
      isPortfolioMode,
      isLoading,
      selectProject,
      refreshProjects
    }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used within a ProjectProvider');
  return context;
};
