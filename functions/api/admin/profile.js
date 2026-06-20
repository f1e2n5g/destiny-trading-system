import { requireAdmin } from '../../../shared/admin-auth.js';
import { errorJson, json } from '../../../shared/http.js';
import {
  activateProfileVersion,
  createProfileVersion,
  getActiveProfile,
  listProfileVersions,
} from '../../../shared/scoring-store.js';

export async function onRequestGet(context) {
  try {
    const admin = requireAdmin(context.request, context.env);
    const active = await getActiveProfile(context.env);
    const versions = await listProfileVersions(context.env);
    return json({ admin, active, versions });
  } catch (error) {
    return errorJson(error, 401);
  }
}

export async function onRequestPost(context) {
  try {
    const admin = requireAdmin(context.request, context.env);
    const body = await context.request.json();
    const version = await createProfileVersion(context.env, {
      config: body.config,
      label: body.label,
      notes: body.notes,
      createdBy: admin.email,
      activate: Boolean(body.activate),
    });
    return json({ ok: true, version });
  } catch (error) {
    return errorJson(error, error.status || 400);
  }
}

export async function onRequestPatch(context) {
  try {
    requireAdmin(context.request, context.env);
    const body = await context.request.json();
    if (!body.versionId) {
      return json({ error: 'Missing versionId.' }, { status: 400 });
    }
    await activateProfileVersion(context.env, body.versionId);
    return json({ ok: true, active_version_id: body.versionId });
  } catch (error) {
    return errorJson(error, error.status || 400);
  }
}
