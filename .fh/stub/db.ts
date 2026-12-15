export const state = { fail: true as boolean };
export const getDatabase = (_a?: unknown) => ({});
export const ref = (_d: unknown, path: string) => ({ path });
export const get = async () => { if (state.fail) throw new Error('sdk-down'); return { exists: () => false, val: () => null }; };
export const set = async () => undefined; export const update = async () => undefined;
export const remove = async () => undefined; export const off = () => undefined;
export const onValue = () => () => undefined; export const runTransaction = async () => ({ committed: true });
export const query = () => ({}); export const orderByChild = () => ({}); export const equalTo = () => ({});
