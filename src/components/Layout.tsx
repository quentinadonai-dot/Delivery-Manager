import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { LogOut, LayoutDashboard, History, Users, Package, Moon, Sun } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { NotificationBell } from './NotificationBell';

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export const Layout: React.FC = () => {
  const { userData } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const navItems = userData?.role === 'superadmin' ? [
    { name: 'Entreprises', path: '/superadmin', icon: LayoutDashboard },
  ] : userData?.role === 'admin' ? [
    { name: 'Tableau de bord', path: '/admin', icon: LayoutDashboard },
    { name: 'Livreurs', path: '/admin/drivers', icon: Users },
    { name: 'Historique', path: '/admin/history', icon: History },
  ] : userData?.role === 'driver' ? [
    { name: 'Nouvelle Livraison', path: '/driver', icon: Package },
    { name: 'Historique', path: '/driver/history', icon: History },
  ] : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col md:flex-row transition-colors">
      {/* Sidebar for desktop, Bottom nav for mobile */}
      <aside className="bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 w-full md:w-64 flex-shrink-0 flex flex-col fixed md:relative bottom-0 z-10 md:h-screen transition-colors">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 hidden md:block">
          <h1 className="text-xl font-bold text-indigo-600 dark:text-indigo-400">Delivery Manager</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{userData?.name}</p>
        </div>
        
        <nav className="flex-1 flex md:flex-col overflow-x-auto md:overflow-y-auto p-2 md:p-4 gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-colors flex-1 md:flex-none justify-center md:justify-start",
                  isActive 
                    ? "bg-indigo-50 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-medium" 
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 hover:text-gray-900 dark:hover:text-gray-200"
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="hidden md:block">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-2 md:p-4 border-t border-gray-200 dark:border-gray-700 hidden md:flex flex-col gap-2">
          <button
            onClick={toggleTheme}
            className="flex items-center gap-3 px-4 py-3 w-full text-left text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl transition-colors"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            <span>{theme === 'light' ? 'Mode sombre' : 'Mode clair'}</span>
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 w-full text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0 relative">
        <div className="md:hidden p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center sticky top-0 z-10 transition-colors">
          <h1 className="text-lg font-bold text-indigo-600 dark:text-indigo-400">Delivery Manager</h1>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="text-gray-500 dark:text-gray-400 p-2">
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
            {userData?.role === 'admin' && <NotificationBell />}
            <button onClick={handleLogout} className="text-gray-500 dark:text-gray-400 p-2">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {/* Desktop top bar for bell */}
        <div className="hidden md:flex justify-end p-4 max-w-5xl mx-auto w-full">
          {userData?.role === 'admin' && <NotificationBell />}
        </div>

        <div className="p-4 md:p-8 max-w-5xl mx-auto pt-0 md:pt-4">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
