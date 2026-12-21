import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { organizationsApi } from '../../services/apiClient';
import { ORGANIZATION_ROLES, PERMISSIONS } from '../../services/constants';
import {
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

export function TeamPage() {
  const { user, activeOrgId, activeOrganization, can, loadOrganizations, announce } = useAuth();

  const canUpdateOrg = can(PERMISSIONS.ORG_UPDATE);
  const canManageMembers = can(PERMISSIONS.MEMBERSHIP_MANAGE);
  const canReadInvites = can(PERMISSIONS.INVITATION_READ);
  const canManageInvites = can(PERMISSIONS.INVITATION_MANAGE);

  const [orgName, setOrgName] = useState(activeOrganization?.name || '');
  const [savingOrg, setSavingOrg] = useState(false);

  const [memberships, setMemberships] = useState([]);
  const [membersPage, setMembersPage] = useState(1);
  const [membersTotal, setMembersTotal] = useState(0);
  const [invitations, setInvitations] = useState([]);
  const [invitesPage, setInvitesPage] = useState(1);
  const [invitesTotal, setInvitesTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState(null);

  useEffect(() => {
    setOrgName(activeOrganization?.name || '');
  }, [activeOrganization]);

  const loadTeamData = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const [membersRes, invitesRes] = await Promise.all([
        organizationsApi.listMemberships(activeOrgId, { page: membersPage, page_size: 20 }),
        canReadInvites
          ? organizationsApi.listInvitations(activeOrgId, { page: invitesPage, page_size: 20 })
          : Promise.resolve({ items: [], total: 0 }),
      ]);
      setMemberships(membersRes?.items || []);
      setMembersTotal(membersRes?.total || 0);
      setInvitations(invitesRes?.items || []);
      setInvitesTotal(invitesRes?.total || 0);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, membersPage, invitesPage, canReadInvites]);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  async function handleUpdateOrg(event) {
    event.preventDefault();
    if (!activeOrgId) return;
    setSavingOrg(true);
    setError(null);
    try {
      await organizationsApi.update(activeOrgId, { name: orgName.trim() });
      await loadOrganizations();
      announce('Updated organization name.');
    } catch (err) {
      setError(err);
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleRoleChange(membershipId, nextRole) {
    setError(null);
    try {
      await organizationsApi.updateMembershipRole(activeOrgId, membershipId, nextRole);
      announce(`Updated member role to ${nextRole}.`);
      await loadTeamData();
    } catch (err) {
      setError(err);
    }
  }

  async function handleRemoveMember(membership) {
    setError(null);
    try {
      await organizationsApi.removeMembership(activeOrgId, membership.id);
      if (membership.user_id === user?.id) {
        await loadOrganizations();
        announce('Left organization.');
      } else {
        await loadTeamData();
        announce(`Removed ${membership.user_full_name}.`);
      }
    } catch (err) {
      setError(err);
    }
  }

  async function handleSendInvite(event) {
    event.preventDefault();
    setInviting(true);
    setInviteError(null);
    try {
      await organizationsApi.createInvitation(activeOrgId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      announce(`Sent invitation to ${inviteEmail.trim()}.`);
      setInviteEmail('');
      setInviteRole('member');
      setInviteOpen(false);
      await loadTeamData();
    } catch (err) {
      setInviteError(err);
    } finally {
      setInviting(false);
    }
  }

  async function handleRevokeInvite(invitationId) {
    setError(null);
    try {
      await organizationsApi.revokeInvitation(activeOrgId, invitationId);
      announce('Revoked invitation.');
      await loadTeamData();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Team &amp; Organization Access</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage workspace settings, member RBAC roles, and pending invitations.
          </p>
        </div>
        {canManageInvites && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Invite Member</span>
          </button>
        )}
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {canUpdateOrg && activeOrganization && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 max-w-2xl">
          <h3 className="text-sm font-semibold text-slate-900">Organization details</h3>
          <form onSubmit={handleUpdateOrg} className="mt-4 flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-60">
              <label
                htmlFor="org-settings-name"
                className="block text-xs font-medium text-slate-700"
              >
                Organization name
              </label>
              <input
                id="org-settings-name"
                type="text"
                required
                minLength={2}
                maxLength={200}
                placeholder="Acme Accessibility Team"
                value={orgName}
                onChange={(event) => setOrgName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={savingOrg}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              {savingOrg ? 'Saving...' : 'Save Name'}
            </button>
          </form>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Members ({membersTotal})</h3>
        </div>
        {loading ? (
          <LoadingRows rows={3} columns={4} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberships.map((member) => {
                  const isSelf = member.user_id === user?.id;
                  return (
                    <tr key={member.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">
                          {member.user_full_name} {isSelf ? '(You)' : ''}
                        </p>
                        <p className="text-xs text-slate-500">{member.user_email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        {canManageMembers ? (
                          <select
                            aria-label={`Role for ${member.user_full_name}`}
                            value={member.role}
                            onChange={(event) => handleRoleChange(member.id, event.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                          >
                            {ORGANIZATION_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-slate-700">{member.role}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(member.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {(isSelf || canManageMembers) && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member)}
                            className="rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                          >
                            {isSelf ? 'Leave' : 'Remove'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PaginationControls
          page={membersPage}
          totalPages={Math.ceil(membersTotal / 20)}
          total={membersTotal}
          pageSize={20}
          onPageChange={setMembersPage}
        />
      </section>

      {canReadInvites && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Invitations ({invitesTotal})</h3>
          </div>
          {invitations.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No invitations have been sent for this organization.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Expires</th>
                    {canManageInvites && <th className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invitations.map((inv) => {
                    const statusLabel = inv.accepted_at
                      ? 'Accepted'
                      : inv.revoked_at
                        ? 'Revoked'
                        : 'Pending';
                    const tone = inv.accepted_at
                      ? 'success'
                      : inv.revoked_at
                        ? 'danger'
                        : 'warning';
                    const isPending = !inv.accepted_at && !inv.revoked_at;
                    return (
                      <tr key={inv.id}>
                        <td className="px-5 py-3.5 text-slate-900">{inv.email}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">{inv.role}</td>
                        <td className="px-5 py-3.5">
                          <StatusIndicator label={statusLabel} tone={tone} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(inv.expires_at)}
                        </td>
                        {canManageInvites && (
                          <td className="px-5 py-3.5 text-right">
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => handleRevokeInvite(inv.id)}
                                aria-label={`Revoke invitation for ${inv.email}`}
                                title="Revoke invitation"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls
            page={invitesPage}
            totalPages={Math.ceil(invitesTotal / 20)}
            total={invitesTotal}
            pageSize={20}
            onPageChange={setInvitesPage}
          />
        </section>
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite team member"
        subtitle="Send a role-scoped invitation to join the active organization."
      >
        <form onSubmit={handleSendInvite} className="space-y-4">
          <ErrorBanner error={inviteError} onDismiss={() => setInviteError(null)} />
          <div>
            <label htmlFor="invite-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="teammate@company.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="invite-role" className="block text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ORGANIZATION_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={inviting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {inviting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
