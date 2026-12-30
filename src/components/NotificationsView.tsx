import { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type { DriverNotification, NotificationPriority } from '../types';
import {
  NOTIFICATION_AUTHOR_ROLE_LABELS,
  NOTIFICATION_PRIORITY_LABELS,
  NOTIFICATION_PRIORITY_STYLES,
} from '../constants';

interface NotificationsViewProps {
  notifications: DriverNotification[];
  canManage: boolean;
  isDriverUser: boolean;
  linkedDriverId?: string;
  readIds: string[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onAdd: () => void;
  onEdit: (notification: DriverNotification) => void;
  onTogglePin: (notification: DriverNotification) => Promise<void>;
  onDelete: (notification: DriverNotification) => void;
}

function formatTimestampSq(n: DriverNotification): string {
  const ts = n.createdAt;
  if (!ts || typeof ts.toDate !== 'function') return 'Tani';
  const d = ts.toDate();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} · ${hh}:${min}`;
}

export function NotificationsView({
  notifications,
  canManage,
  isDriverUser,
  linkedDriverId,
  readIds,
  onMarkRead,
  onMarkAllRead,
  onAdd,
  onEdit,
  onTogglePin,
  onDelete,
}: NotificationsViewProps) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | NotificationPriority>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'broadcast' | 'personal'>('all');

  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications
      .filter((n) => {
        if (priorityFilter !== 'all' && n.priority !== priorityFilter) return false;
        if (scopeFilter === 'broadcast' && n.targetDriverId) return false;
        if (scopeFilter === 'personal' && !n.targetDriverId) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q) ||
          n.authorName.toLowerCase().includes(q) ||
          (n.targetDriverName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
  }, [notifications, search, priorityFilter, scopeFilter]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)).length,
    [notifications, readSet],
  );

  const urgentCount = useMemo(
    () => notifications.filter((n) => n.priority === 'urgent').length,
    [notifications],
  );

  const pinnedCount = useMemo(
    () => notifications.filter((n) => n.pinned).length,
    [notifications],
  );

  return (
    <div className="space-y-5">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Gjithsej njoftime</p>
          <p className="font-display text-2xl font-bold text-[#1F3159] tabular-nums">
            {notifications.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {isDriverUser ? 'Njoftime për ju & flotën' : 'Aktive në platformë'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Të palexuara</p>
          <p className="font-display text-2xl font-bold text-orange-600 tabular-nums">
            {unreadCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {unreadCount > 0 ? 'Presin leximin tuaj' : 'Jeni në hap me të rejat'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Urgjente</p>
          <p className="font-display text-2xl font-bold text-red-700 tabular-nums">
            {urgentCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Me përparësi të lartë</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Të fiksuara</p>
          <p className="font-display text-2xl font-bold text-slate-800 tabular-nums">
            {pinnedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Shfaqen të parat në krye</p>
        </div>
      </div>

      {/* Filters & actions toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kërko titull, mesazh ose dërgues..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | NotificationPriority)
            }
            aria-label="Filtro sipas rëndësisë"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          >
            <option value="all">Të gjitha rëndësitë</option>
            <option value="urgent">Urgjent</option>
            <option value="important">I rëndësishëm</option>
            <option value="info">Informativ</option>
          </select>

          <select
            value={scopeFilter}
            onChange={(e) =>
              setScopeFilter(e.target.value as 'all' | 'broadcast' | 'personal')
            }
            aria-label="Filtro sipas marrësit"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          >
            <option value="all">Të gjithë marrësit</option>
            <option value="broadcast">Për të gjithë shoferët</option>
            <option value="personal">
              {linkedDriverId ? 'Direkt për ju' : 'Për shofer specifik'}
            </option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 text-slate-500" />
              Shëno të gjitha të lexuara
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Njoftim i ri
            </button>
          )}
        </div>
      </div>

      {/* Feed */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Bell className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-900 mb-1">
            Nuk ka njoftime për t&apos;u shfaqur
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {canManage
              ? 'Dërgoni njoftimin e parë për të informuar shoferët për orare, detyra ose ndryshime.'
              : 'Kur administratori ose menaxherët të publikojnë njoftime, do të shfaqen këtu.'}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Dërgo njoftim të ri
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const style = NOTIFICATION_PRIORITY_STYLES[n.priority];
            const isRead = readSet.has(n.id);
            const isPersonal = Boolean(n.targetDriverId);

            return (
              <article
                key={n.id}
                onClick={() => {
                  if (!isRead) onMarkRead(n.id);
                }}
                className={`bg-white border rounded-xl p-5 transition-colors ${
                  !isRead
                    ? 'border-orange-300 ring-1 ring-orange-100'
                    : n.priority === 'urgent'
                      ? 'border-red-200'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      {!isRead && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-orange-500 text-white">
                          E re
                        </span>
                      )}
                      {n.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 text-slate-700">
                          <Pin className="w-3 h-3 text-orange-500" />
                          Fiksuar
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded border ${style.bg} ${style.text} ${style.border}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                        {NOTIFICATION_PRIORITY_LABELS[n.priority]}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-slate-50 text-slate-600 border border-slate-200">
                        {isPersonal ? (
                          <>
                            <User className="w-3 h-3" />
                            {n.targetDriverName || 'Shofer specifik'}
                          </>
                        ) : (
                          <>
                            <Users className="w-3 h-3" />
                            Të gjithë shoferët
                          </>
                        )}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[#1F3159]">
                      {n.title}
                    </h3>
                    <p className="text-sm text-slate-700 mt-1.5 whitespace-pre-line leading-relaxed">
                      {n.message}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                      <span>
                        Dërguar nga{' '}
                        <strong className="text-slate-700 font-semibold">
                          {n.authorName}
                        </strong>{' '}
                        ({NOTIFICATION_AUTHOR_ROLE_LABELS[n.authorRole]})
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{formatTimestampSq(n)}</span>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                        title="Shëno si të lexuar"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Lexuar
                      </button>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onTogglePin(n)}
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            n.pinned
                              ? 'text-orange-600 bg-orange-50 hover:bg-orange-100'
                              : 'text-slate-500 hover:text-orange-600 hover:bg-orange-50'
                          }`}
                          title={n.pinned ? 'Hiq nga fiksimi' : 'Fikso në krye'}
                          aria-label={n.pinned ? 'Hiq nga fiksimi' : 'Fikso në krye'}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(n)}
                          className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                          title="Ndrysho"
                          aria-label="Ndrysho njoftimin"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(n)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          title="Fshi"
                          aria-label="Fshi njoftimin"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
