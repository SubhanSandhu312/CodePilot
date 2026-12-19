let onSignedOut = () => {};
export const setSignedOutHandler = (handler) => { onSignedOut = handler; };

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'x-requested-with': 'codepilot', ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // The admin portal has its own password, so its 401s must not sign the user out.
    if (response.status === 401 && !path.startsWith('/auth/') && !path.startsWith('/admin')) onSignedOut();
    const error = new Error(data.error || `Request failed (${response.status}). Check that the API is running.`);
    error.status = response.status;
    throw error;
  }
  return data;
}
