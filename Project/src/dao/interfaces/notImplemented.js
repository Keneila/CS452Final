/* JavaScript has no interface keyword, so each DAO interface is an abstract class whose methods
   throw until a concrete DAO overrides them. */
export function notImplemented(iface, method) {
  return Promise.reject(new Error(iface + '.' + method + '() is not implemented by this DAO.'));
}
