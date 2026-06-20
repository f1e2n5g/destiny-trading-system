const DEFAULT_ADMIN_EMAIL = 'f1e2n5g@gmail.com';

export function adminEmails(env) {
  return String(env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAIL)
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function accessEmail(request) {
  return (
    request.headers.get('cf-access-authenticated-user-email') ||
    request.headers.get('Cf-Access-Authenticated-User-Email') ||
    ''
  ).toLowerCase();
}

export function accessJwt(request) {
  return (
    request.headers.get('cf-access-jwt-assertion') ||
    request.headers.get('Cf-Access-Jwt-Assertion') ||
    ''
  );
}

export function requireAdmin(request, env) {
  const url = new URL(request.url);
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
    return { email: 'local-admin@example.test', local: true };
  }

  const email = accessEmail(request);
  const jwt = accessJwt(request);
  if (email && jwt && adminEmails(env).includes(email)) return { email };

  const error = new Error('Cloudflare Access authentication is required.');
  error.status = 401;
  throw error;
}
