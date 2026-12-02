import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, Trash2 } from 'lucide-react';
import type { AuthUser } from '../App';

interface ManagedUser {
  id: number;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  lastActiveAt: string | null;
  isOnline: boolean;
}

interface UsersTabProps {
  authBase: string;
  currentUser: AuthUser;
}

export function UsersTab({ authBase, currentUser }: UsersTabProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${authBase}/users`);
      if (!res.ok) throw new Error('Unable to load user directory.');
      setUsers(await res.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error loading users');
    } finally {
      setLoading(false);
    }
  }, [authBase]);

  useEffect(() => {
    if (currentUser.isAdmin) {
      void loadUsers();
      const timer = setInterval(() => void loadUsers(), 15000);
      return () => clearInterval(timer);
    }
  }, [currentUser.isAdmin, loadUsers]);

  if (!currentUser.isAdmin) {
    return (
      <div className="p-4 rounded-lg bg-[#2A1215] border border-[#5C1D24] text-[#FCA5A5] text-xs flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>403 — Administrator access required.</span>
      </div>
    );
  }

  const handleToggleAdmin = async (target: ManagedUser) => {
    setBusyId(target.id);
    setError(null);
    try {
      const res = await fetch(`${authBase}/users/${target.id}/toggle-admin`, {
        method: 'PUT',
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || 'Failed to update role');
      }
      await loadUsers();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Role update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (target: ManagedUser) => {
    if (!window.confirm(`Remove user "${target.username}"?`)) return;
    setBusyId(target.id);
    setError(null);
    try {
      const res = await fetch(`${authBase}/users/${target.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || 'Failed to delete user');
      }
      await loadUsers();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const onlineCount = users.filter((u) => u.isOnline).length;

  return (
    <div className="space-y-5">
      {/* Compact Telemetry Strip */}
      <div className="grid grid-cols-3 gap-4 bg-[#111113] border border-[#27272A] rounded-xl p-4">
        <div>
          <div className="text-[11px] text-[#71717A]">Total users</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-[#FAFAFA] mt-0.5">
            {users.length}
          </div>
        </div>
        <div className="border-l border-[#27272A] pl-4">
          <div className="text-[11px] text-[#71717A]">Active sessions</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-[#4ADE80] mt-0.5">
            {onlineCount}
          </div>
        </div>
        <div className="border-l border-[#27272A] pl-4">
          <div className="text-[11px] text-[#71717A]">Admins</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-[#FAFAFA] mt-0.5">
            {users.filter((u) => u.isAdmin).length}
          </div>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Users & sessions</h2>
            <p className="text-xs text-[#71717A]">
              Manage access roles and revoke active accounts.
            </p>
          </div>

          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-[#2A1215] border border-[#5C1D24] text-xs text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#27272A] text-[11px] font-medium text-[#71717A]">
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 px-4">Session</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Last seen</th>
                <th className="py-2.5 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272A]/70">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <tr key={u.id} className="hover:bg-[#18181B]/60 transition">
                    <td className="py-3 pr-4 font-mono font-medium text-[#FAFAFA]">
                      {u.username}
                      {isSelf && <span className="ml-1.5 text-[11px] text-[#71717A]">(you)</span>}
                    </td>

                    <td className="py-3 px-4">
                      {u.isOnline ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#052E16] text-[11px] font-mono text-[#4ADE80]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                          online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#18181B] text-[11px] font-mono text-[#71717A]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#52525B]" />
                          offline
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded ${
                          u.isAdmin
                            ? 'bg-[#27272A] text-[#FAFAFA]'
                            : 'bg-[#18181B] text-[#71717A]'
                        }`}
                      >
                        {u.isAdmin ? 'admin' : 'member'}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#71717A]">
                      {u.lastActiveAt
                        ? new Date(u.lastActiveAt).toLocaleString()
                        : '—'}
                    </td>

                    <td className="py-3 pl-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === u.id || isSelf}
                        onClick={() => handleToggleAdmin(u)}
                        className="px-2.5 py-1 rounded border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] disabled:opacity-40 text-[11px] font-medium text-[#D4D4D8] transition"
                      >
                        {u.isAdmin ? 'Demote' : 'Promote'}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === u.id || isSelf}
                        onClick={() => handleDeleteUser(u)}
                        title={isSelf ? 'Cannot remove your own account' : 'Remove user'}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#5C1D24] bg-[#2A1215] hover:bg-[#3B181C] disabled:opacity-40 text-[11px] font-medium text-[#FCA5A5] transition"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}