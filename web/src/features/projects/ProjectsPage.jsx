import { useCallback, useEffect, useState } from 'react';
import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { projectsApi } from '../../services/apiClient';
import { PERMISSIONS } from '../../services/constants';
import {
  EmptyState,
  ErrorBanner,
  LoadingRows,
  PaginationControls,
  StatusIndicator,
  formatDateTime,
} from '../../components/DataStates';
import { Modal } from '../../components/Modal';

export function ProjectsPage() {
  const { activeOrgId, can, announce } = useAuth();
  const canWrite = can(PERMISSIONS.PROJECT_WRITE);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [includeArchived, setIncludeArchived] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await projectsApi.list({
        page,
        page_size: pageSize,
        include_archived: includeArchived,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 0);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, page, includeArchived]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  function openCreate() {
    setEditingProject(null);
    setName('');
    setSlug('');
    setDescription('');
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(project) {
    setEditingProject(project);
    setName(project.name);
    setSlug(project.slug);
    setDescription(project.description || '');
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingProject) {
        await projectsApi.update(editingProject.id, {
          name: name.trim(),
          description: description.trim() || null,
        });
        announce(`Updated project ${name.trim()}.`);
      } else {
        await projectsApi.create({
          name: name.trim(),
          slug: slug.trim() || null,
          description: description.trim() || null,
        });
        announce(`Created project ${name.trim()}.`);
      }
      setModalOpen(false);
      await loadProjects();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive(project) {
    setError(null);
    try {
      await projectsApi.update(project.id, { is_archived: !project.is_archived });
      announce(project.is_archived ? `Restored ${project.name}.` : `Archived ${project.name}.`);
      await loadProjects();
    } catch (err) {
      setError(err);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await projectsApi.delete(deleteTarget.id);
      announce(`Deleted project ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      setError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Projects</h2>
          <p className="mt-1 text-sm text-slate-600">
            Group registered websites, crawl policies, and accessibility audits by product or
            client.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(event) => {
                setIncludeArchived(event.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
            />
            <span>Show archived</span>
          </label>

          {canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Project</span>
            </button>
          )}
        </div>
      </div>

      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      {loading ? (
        <LoadingRows rows={4} columns={5} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No projects found"
          description={
            includeArchived
              ? 'No active or archived projects exist in this organization.'
              : 'Create a project to start registering authorized websites for accessibility audits.'
          }
          actionLabel={canWrite ? 'Create Project' : undefined}
          onAction={canWrite ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Slug</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Updated</th>
                  {canWrite && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((project) => (
                  <tr key={project.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{project.name}</p>
                      {project.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                          {project.description}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{project.slug}</td>
                    <td className="px-5 py-3.5">
                      <StatusIndicator
                        label={project.is_archived ? 'Archived' : 'Active'}
                        tone={project.is_archived ? 'muted' : 'success'}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(project.updated_at)}
                    </td>
                    {canWrite && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(project)}
                            aria-label={`Edit ${project.name}`}
                            title="Edit project"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive(project)}
                            aria-label={
                              project.is_archived
                                ? `Restore ${project.name}`
                                : `Archive ${project.name}`
                            }
                            title={project.is_archived ? 'Restore project' : 'Archive project'}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Archive className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(project)}
                            aria-label={`Delete ${project.name}`}
                            title="Delete project"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationControls
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Edit project' : 'Create project'}
        subtitle="Projects organize websites and audits within the active organization."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <ErrorBanner error={formError} onDismiss={() => setFormError(null)} />
          <div>
            <label htmlFor="project-name" className="block text-sm font-medium text-slate-700">
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Customer Portal"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600"
            />
          </div>

          {!editingProject && (
            <div>
              <label htmlFor="project-slug" className="block text-sm font-medium text-slate-700">
                Slug <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input
                id="project-slug"
                type="text"
                minLength={2}
                maxLength={100}
                pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                value={slug}
                onChange={(event) => setSlug(event.target.value.toLowerCase())}
                placeholder="customer-portal"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-sky-600"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="project-description"
              rows={3}
              maxLength={2000}
              placeholder="Accessibility audit scope, target user flows, and remediation goals"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete project"
        subtitle="This action permanently deletes the project and its registered websites."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Project'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
