import React from 'react';
import {
  Eye,
  ShieldCheck,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { ModeratorRole, ViewAsRoleState } from '../../types/repair';

interface AdminViewAsPanelProps {
  currentViewAs: ViewAsRoleState;
  moderators: Record<string, ModeratorRole>;
  onSelectViewAs: (next: ViewAsRoleState) => void;
}

export function AdminViewAsPanel({
  currentViewAs,
  moderators,
  onSelectViewAs,
}: AdminViewAsPanelProps) {
  const modList = Object.values(moderators).sort((a, b) => a.username.localeCompare(b.username));

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Eye className="w-5 h-5 text-orange-400" />
            &ldquo;View As&rdquo; Role Preview
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Safely preview how WrenchItGuide looks to a Guest, New Member, or specific Moderator in read-only mode — without changing your real account or security permissions.
          </p>
        </div>

        {currentViewAs.mode !== 'off' && (
          <button
            type="button"
            onClick={() => onSelectViewAs({ mode: 'off' })}
            className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            Exit Preview Mode
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onSelectViewAs({ mode: 'guest' })}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
            currentViewAs.mode === 'guest'
              ? 'bg-orange-500/15 border-orange-500/50'
              : 'bg-[#131720] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <User className="w-4 h-4 text-sky-400" />
            Guest Visitor
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Hides Admin/Moderator menus and signed-in controls so you see public banners, hero copy, and read-only locks as a first-time visitor.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectViewAs({ mode: 'new_member' })}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
            currentViewAs.mode === 'new_member'
              ? 'bg-orange-500/15 border-orange-500/50'
              : 'bg-[#131720] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            New Member
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Previews the signed-in member experience without any Admin or Moderator privileges, including posting pauses and approval queue notices.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectViewAs({ mode: 'off' })}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
            currentViewAs.mode === 'off'
              ? 'bg-emerald-500/10 border-emerald-500/40'
              : 'bg-[#131720] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="w-4 h-4 text-orange-400" />
            Full Admin (Default)
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Standard view with your full verified administrator controls and all management sections visible.
          </p>
        </button>
      </div>

      {/* Preview as Specific Moderator */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-3">
        <div className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          Preview as Specific Moderator
        </div>
        {modList.length === 0 ? (
          <p className="text-xs text-slate-500">
            No moderators are assigned yet. Promote a member in Users &amp; Roles to preview their exact permission view here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {modList.map((m) => {
              const active =
                currentViewAs.mode === 'moderator' && currentViewAs.moderatorUid === m.uid;
              const perms = m.permissions;
              const enabledLabels = [
                perms?.editVerifyGuides !== false ? 'Guides' : null,
                perms?.deleteGuides !== false ? 'Delete Guides' : null,
                perms?.deleteComments !== false ? 'Comments' : null,
                perms?.editProblems !== false ? 'Problems' : null,
                perms?.manageUsers !== false ? 'Users' : null,
                perms?.resolveReports !== false ? 'Reports' : null,
              ].filter(Boolean);
              return (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() =>
                    onSelectViewAs({
                      mode: 'moderator',
                      moderatorUid: m.uid,
                      moderatorName: m.username || 'Moderator',
                    })
                  }
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 border-orange-500/50'
                      : 'bg-[#0B0D10] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{m.username || 'Moderator'}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Can access: {enabledLabels.length > 0 ? enabledLabels.join(', ') : 'None'}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
