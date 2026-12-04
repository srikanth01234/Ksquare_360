const modules = {
  dashboard: ['view'],
  sites: ['view', 'create', 'edit', 'delete'],
  dailyUpdates: ['view', 'create', 'delete'],
  expenses: ['view', 'create', 'edit', 'delete'],
  payments: ['view', 'create', 'edit', 'delete'],
  invoices: ['view', 'create', 'edit', 'delete'],
  materials: ['view', 'create', 'edit', 'delete'],
  godown: ['view', 'create'],
  labour: ['view', 'create', 'edit', 'delete'],
  clients: ['view', 'create', 'edit', 'delete'],
  employees: ['view', 'create', 'edit', 'delete'],
  reports: ['view'],
  dropdowns: ['view', 'create', 'edit', 'delete'],
  users: ['view', 'create', 'edit'],
  roles: ['view', 'edit'],
};

const all = Object.entries(modules).flatMap(([module, actions]) => actions.map(action => module + ':' + action));
const scopedModules = new Set(['dashboard', 'sites', 'dailyUpdates', 'expenses', 'payments', 'invoices', 'labour']);
const scoped = all.filter(key => {
  const [module, action] = key.split(':');
  return (scopedModules.has(module) && !(module === 'sites' && action === 'create'))
    || ['materials:view', 'dropdowns:view'].includes(key);
});
const defaults = [
  { key: 'admin', name: 'Admin', scope: 'all', permissions: all },
  { key: 'manager', name: 'Manager', scope: 'assigned', permissions: [
    'dashboard:view', 'sites:view', 'sites:edit', 'dailyUpdates:view', 'dailyUpdates:create',
    'expenses:view', 'expenses:create', 'expenses:edit', 'payments:view', 'invoices:view',
    'labour:view', 'materials:view', 'dropdowns:view',
  ] },
  { key: 'accounts', name: 'Accounts', scope: 'all', permissions: [
    'sites:view', 'expenses:view', 'expenses:create', 'expenses:edit', 'payments:view',
    'payments:create', 'payments:edit', 'invoices:view', 'invoices:create', 'invoices:edit',
    'materials:view', 'dropdowns:view',
  ] },
  { key: 'site-staff', name: 'Site Staff', scope: 'assigned', permissions: [
    'sites:view', 'dailyUpdates:view', 'dailyUpdates:create', 'materials:view', 'dropdowns:view',
  ] },
];

function can(user, permission) {
  return Boolean(user && (user.role.key === 'admin' || user.role.permissions.includes(permission)));
}

module.exports = { modules, all, scoped, defaults, can };
