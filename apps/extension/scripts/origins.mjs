// Shared origin validation for extension builds and store packaging.
export function validateHttpsOrigin(raw, label, options = {}) {
  const value = String(raw || '').trim();
  if (!value) throw new Error(`${label} is required. Example: https://api.example.com`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid URL origin, for example https://api.example.com.`);
  }
  if (url.protocol !== 'https:') throw new Error(`${label} must use https://.`);
  if (url.username || url.password) throw new Error(`${label} must not contain a username or password.`);
  const allowPath = options.allowPath === true;
  if (!allowPath && url.pathname !== '/' && url.pathname !== '') throw new Error(`${label} must be an origin without a path.`);
  if (url.search || url.hash) throw new Error(`${label} must not contain a query string or fragment.`);
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') {
    throw new Error(`${label} must not be localhost.`);
  }
  if (host.includes('*')) throw new Error(`${label} must not contain wildcards.`);
  if (allowPath) {
    // Website bases may include a sub-path, for example https://user.github.io/PAWBIT.
    const path = url.pathname.replace(/\/+$/, '');
    return path ? `${url.origin}${path}` : url.origin;
  }
  return url.origin;
}
