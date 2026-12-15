import { useState, useEffect, lazy, Suspense } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import { useApp } from './contexts/AppContext';
import { LoginPage } from './components/login-page';
import { AppHeader } from './components/AppHeader';
import { UserProfileModal } from './components/UserProfileModal';
import { MessageSquare, Search, Trash2, Loader2, UserCheck, X, ChevronRight } from 'lucide-react';

const ChatBox = lazy(() => import('./components/chat-box').then(m => ({ default: m.ChatBox })));
const AdminPanel = lazy(() => import('./components/admin-panel').then(m => ({ default: m.AdminPanel })));

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const { currentUser, logout, chatHistory, clearChatHistory, deleteChatSession, users, updateUserStatus } = useApp();
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [chatResetKey, setChatResetKey] = useState(0);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPendingCardVisible, setIsPendingCardVisible] = useState(true);

  const pendingUsers = users.filter(u => u.status === 'pending');

  const handleGoHome = () => {
    setActiveSessionId(null);
    setIsAdminMode(false);
    setChatResetKey(prev => prev + 1);
    setIsHistoryDrawerOpen(false);
  };

  // Global keydown shortcuts (Ctrl+K to open search & history)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsHistoryDrawerOpen(true);
        setTimeout(() => {
          const searchInput = document.getElementById('history-search-input');
          if (searchInput) searchInput.focus();
        }, 100);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // If user is not authenticated, render Full-Page Enterprise Login Screen
  if (!currentUser) {
    return <LoginPage />;
  }

  const filteredSessions = chatHistory
    .filter(s => s.userEmail === currentUser.email)
    .filter(s => {
      if (!searchTerm.trim()) return true;
      return s.messages.some(m => m.text.toLowerCase().includes(searchTerm.toLowerCase()));
    });

  return (
    <div className="h-[100dvh] min-h-[100dvh] w-screen flex flex-col bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 font-sans overflow-hidden antialiased relative">
      
      <AppHeader
        currentUser={currentUser}
        pendingCount={pendingUsers.length}
        isAdminMode={isAdminMode}
        isHistoryOpen={isHistoryDrawerOpen}
        onGoHome={handleGoHome}
        onToggleHistory={() => setIsHistoryDrawerOpen(!isHistoryDrawerOpen)}
        onToggleAdmin={() => setIsAdminMode(!isAdminMode)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onLogout={() => { logout(); setIsAdminMode(false); }}
      />

      {/* 🚀 Slide-Over Drawer for History (Clean & Out of the way) */}
      {isHistoryDrawerOpen && (
        <div className="fixed inset-0 z-40 flex animate-fade-in select-none">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsHistoryDrawerOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative ml-0 sm:ml-auto w-full max-w-sm bg-white dark:bg-zinc-950 h-full shadow-2xl border-r sm:border-r-0 sm:border-l border-slate-200 dark:border-zinc-800 flex flex-col z-50 animate-in slide-in-from-left sm:slide-in-from-right duration-200">
            
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/70 dark:bg-zinc-900">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Histórico de Atendimentos
                </h3>
              </div>
              <button
                onClick={() => setIsHistoryDrawerOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Fechar (Esc)"
              aria-label="Fechar histórico"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-zinc-900">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  id="history-search-input"
                  type="text"
                  placeholder="Buscar no histórico..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 focus:border-[#5c24ff] rounded-lg text-base sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500 focus:outline-hidden transition-colors"
                />
              </div>
            </div>

            {/* Sessions List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {filteredSessions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-xs font-semibold text-slate-500">Nenhum atendimento gravado</p>
                  <p className="text-[11px] text-slate-500">As consultas que você fizer com o SynCop serão guardadas aqui.</p>
                </div>
              ) : (
                filteredSessions.map((session) => {
                  const firstUserMsg = session.messages.find(m => m.sender === 'user')?.text || `Sessão ${session.id}`;
                  const isActive = activeSessionId === session.id;
                  return (
                    <div
                      key={session.id}
                      className={`w-full text-left p-3 rounded-xl border transition-all group flex items-start justify-between gap-2 ${
                        isActive 
                          ? 'bg-syngular-purple-subtle dark:bg-violet-500/10 border-syngular-purple/30 dark:border-violet-400/30 text-slate-900 dark:text-white' 
                          : 'bg-white dark:bg-zinc-900 border-slate-200/80 dark:border-slate-800 hover:border-[#5c24ff]/50 text-slate-700 dark:text-slate-300 shadow-2xs'
                      }`}
                    >
                      <div 
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => { 
                          setActiveSessionId(session.id); 
                          setIsAdminMode(false); 
                          setIsHistoryDrawerOpen(false);
                        }}
                      >
                        <p className="text-xs font-bold truncate leading-tight group-hover:text-[#5c24ff] transition-colors">{firstUserMsg}</p>
                        <span className="text-xs text-slate-500 block mt-1">
                          {new Date(session.timestamp).toLocaleDateString('pt-BR')} • {session.messages.length} msg(s)
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 mt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteChatSession(session.id);
                            if (activeSessionId === session.id) {
                              handleGoHome();
                            }
                          }}
                          className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer opacity-70 hover:opacity-100"
                          title="Excluir este atendimento do histórico"
              aria-label="Excluir este atendimento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <ChevronRight 
                          onClick={() => { 
                            setActiveSessionId(session.id); 
                            setIsAdminMode(false); 
                            setIsHistoryDrawerOpen(false);
                          }}
                          className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-[#5c24ff] group-hover:translate-x-0.5 transition-all cursor-pointer" 
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer with Clear History Option */}
            {filteredSessions.length > 0 && (
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-zinc-900 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 font-medium">
                  {filteredSessions.length} atendimento(s)
                </span>
                <button
                  onClick={() => {
                    if (confirm('Deseja limpar todo o histórico de conversas gravado?')) {
                      clearChatHistory();
                    }
                  }}
                  className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600 transition-colors p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar Tudo</span>
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Main Viewport Shell */}
      <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col">
        
        {/* Floating Card for Pending Access Requests (Admin Only) */}
        {currentUser.role === 'admin' && pendingUsers.length > 0 && isPendingCardVisible && !isAdminMode && (
          <div className="absolute top-4 right-4 z-40 max-w-sm w-[calc(100vw-2rem)] bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-lg rounded-xl p-3.5">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Nova Solicitação de Acesso</span>
                    <span className="px-1.5 py-0.2 bg-rose-500 text-white text-[11px] font-extrabold rounded-full">
                      {pendingUsers.length} pendente{pendingUsers.length > 1 ? 's' : ''}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                    <strong className="text-slate-800 dark:text-slate-200">{pendingUsers[0].name}</strong> ({pendingUsers[0].email})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsPendingCardVisible(false)}
                className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 p-1 cursor-pointer shrink-0"
                title="Dispensar aviso"
              aria-label="Dispensar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                onClick={() => {
                  updateUserStatus(pendingUsers[0].email, 'approved');
                }}
                className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Aprovar ({pendingUsers[0].name.split(' ')[0]})</span>
              </button>
              <button
                onClick={() => setIsAdminMode(true)}
                className="py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Ver Painel
              </button>
            </div>
          </div>
        )}

        <Suspense fallback={
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-slate-400" />
            <span className="text-sm text-slate-500 dark:text-zinc-400">Carregando...</span>
          </div>
        }>
          {isAdminMode && currentUser.role === 'admin' ? (
            <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-6xl w-full mx-auto relative z-10">
              <AdminPanel onBack={() => setIsAdminMode(false)} />
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              <ChatBox 
                key={activeSessionId || `home-${chatResetKey}`}
                activeSessionId={activeSessionId}
                onGoHome={handleGoHome}
              />
            </div>
          )}
        </Suspense>
      </main>

      {/* Modal de Perfil & Alteração de Senha */}
      <UserProfileModal 
        isOpen={isProfileModalOpen} 
        onClose={() => setIsProfileModalOpen(false)} 
      />
    </div>
  );
}